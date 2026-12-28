import AVFoundation
import Metal
import UIKit
import simd

/// Shows one picture of the camera, exactly when it is told to.
final class CameraPicture: UIView {
    override class var layerClass: AnyClass { CAMetalLayer.self }
    private var metal: CAMetalLayer { layer as! CAMetalLayer }

    private let device: MTLDevice
    private let queue: MTLCommandQueue
    private let camera: MTLRenderPipelineState
    private let pretend: MTLRenderPipelineState
    private var cache: CVMetalTextureCache?

    private struct Look { var fit: simd_float3x3; var unproject: simd_float4x4; var eye: SIMD4<Float> }

    // Built from text when the app starts, so that no separate shader compiler is needed to build the app.
    private static let source = """
    #include <metal_stdlib>
    using namespace metal;
    struct Look { float3x3 fit; float4x4 unproject; float4 eye; };
    struct Point { float4 at [[position]]; float2 uv; };
    vertex Point corner(uint i [[vertex_id]]) {
        float2 p = float2((i << 1) & 2, i & 2);
        Point out; out.at = float4(p * 2 - 1, 0, 1); out.uv = float2(p.x, 1 - p.y); return out;
    }
    fragment float4 camera(Point in [[stage_in]], constant Look &look [[buffer(0)]],
                           texture2d<float> luma [[texture(0)]], texture2d<float> chroma [[texture(1)]]) {
        constexpr sampler s(filter::linear, address::clamp_to_edge);
        float2 uv = (look.fit * float3(in.uv, 1)).xy;
        float y = luma.sample(s, uv).r; float2 c = chroma.sample(s, uv).rg - 0.5;
        return float4(saturate(float3(y + 1.402 * c.y, y - 0.3441 * c.x - 0.7141 * c.y, y + 1.772 * c.x)), 1);
    }
    fragment float4 pretend(Point in [[stage_in]], constant Look &look [[buffer(0)]]) {
        float4 far = look.unproject * float4(in.uv.x * 2 - 1, 1 - in.uv.y * 2, 1, 1);
        float3 d = normalize(far.xyz / far.w - look.eye.xyz), e = look.eye.xyz;
        float3 low = float3(-2.6, -1.4, -3.4), high = float3(2.6, 1.1, 2.2);
        float3 t3 = (select(low, high, d > 0) - e) / d; float t = min(t3.x, min(t3.y, t3.z)); float3 p = e + d * t;
        float shade = 1 - 0.06 * t;
        if (t == t3.y && d.y < 0) { // boards on the floor, half a metre wide
            float2 q = p.xz * 2; float board = fract(sin(floor(q.x) * 12.9) * 43758.5);
            float line = smoothstep(0.0, 0.03, min(fract(q.x), 1 - fract(q.x))) * smoothstep(0.0, 0.02, min(fract(q.y * 0.5 + board), 1 - fract(q.y * 0.5 + board)));
            return float4(mix(float3(0.30, 0.21, 0.15), float3(0.62, 0.48, 0.35) * (0.86 + 0.2 * board), line) * shade, 1);
        }
        float3 wall = t == t3.y ? float3(0.9) : (t == t3.x ? float3(0.74, 0.72, 0.68) : float3(0.80, 0.78, 0.73));
        return float4(wall * shade * (p.y < -1.3 && t != t3.y ? 0.7 : 1), 1);
    }
    """

    static func make() -> CameraPicture? {
        guard let device = MTLCreateSystemDefaultDevice(), let queue = device.makeCommandQueue(),
              let library = try? device.makeLibrary(source: CameraPicture.source, options: nil) else { return nil }
        func pipeline(_ name: String) -> MTLRenderPipelineState? {
            let d = MTLRenderPipelineDescriptor()
            d.vertexFunction = library.makeFunction(name: "corner")
            d.fragmentFunction = library.makeFunction(name: name)
            d.colorAttachments[0].pixelFormat = .bgra8Unorm
            return try? device.makeRenderPipelineState(descriptor: d)
        }
        guard let camera = pipeline("camera"), let pretend = pipeline("pretend") else { return nil }
        return CameraPicture(device, queue, camera, pretend)
    }

    private init(_ device: MTLDevice, _ queue: MTLCommandQueue, _ camera: MTLRenderPipelineState, _ pretend: MTLRenderPipelineState) {
        self.device = device; self.queue = queue; self.camera = camera; self.pretend = pretend
        super.init(frame: .zero)
        CVMetalTextureCacheCreate(nil, nil, device, nil, &cache)
        metal.device = device
        metal.pixelFormat = .bgra8Unorm
        metal.isOpaque = true
        metal.presentsWithTransaction = true // reaches the screen together with the page above it
        isUserInteractionEnabled = false
    }
    required init?(coder: NSCoder) { nil }

    override func layoutSubviews() {
        super.layoutSubviews()
        let scale = min(window?.screen.scale ?? 2, 2)
        metal.drawableSize = CGSize(width: max(1, bounds.width * scale), height: max(1, bounds.height * scale))
    }

    func show(_ sight: Sight) {
        guard let drawable = metal.nextDrawable(), let buffer = draw(sight, to: drawable.texture) else { return }
        buffer.commit()
        buffer.waitUntilScheduled()
        drawable.present()
    }

    /// The same picture as an image, for a photo with the pet.
    func still(_ sight: Sight) -> UIImage? {
        let size = metal.drawableSize
        let d = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .bgra8Unorm, width: Int(size.width), height: Int(size.height), mipmapped: false)
        d.usage = [.renderTarget, .shaderRead]
        d.storageMode = .shared
        guard let texture = device.makeTexture(descriptor: d), let buffer = draw(sight, to: texture) else { return nil }
        buffer.commit()
        buffer.waitUntilCompleted()
        let row = d.width * 4
        var bytes = [UInt8](repeating: 0, count: row * d.height)
        texture.getBytes(&bytes, bytesPerRow: row, from: MTLRegionMake2D(0, 0, d.width, d.height), mipmapLevel: 0)
        let info = CGBitmapInfo.byteOrder32Little.rawValue | CGImageAlphaInfo.noneSkipFirst.rawValue
        guard let provider = CGDataProvider(data: Data(bytes) as CFData),
              let image = CGImage(width: d.width, height: d.height, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: row,
                                  space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGBitmapInfo(rawValue: info),
                                  provider: provider, decode: nil, shouldInterpolate: false, intent: .defaultIntent) else { return nil }
        return UIImage(cgImage: image)
    }

    private func draw(_ sight: Sight, to texture: MTLTexture) -> MTLCommandBuffer? {
        guard let buffer = queue.makeCommandBuffer() else { return nil }
        let pass = MTLRenderPassDescriptor()
        pass.colorAttachments[0].texture = texture
        pass.colorAttachments[0].loadAction = .dontCare
        pass.colorAttachments[0].storeAction = .store
        guard let encoder = buffer.makeRenderCommandEncoder(descriptor: pass) else { return nil }
        let f = sight.fit
        let across = SIMD3<Float>(Float(f.a), Float(f.b), 0), down = SIMD3<Float>(Float(f.c), Float(f.d), 0), shift = SIMD3<Float>(Float(f.tx), Float(f.ty), 1)
        var look = Look(fit: simd_float3x3(across, down, shift),
                        unproject: sight.pose * sight.projection.inverse, eye: sight.pose.columns.3)
        if let pixels = sight.pixels {
            guard let y = plane(pixels, 0, .r8Unorm), let c = plane(pixels, 1, .rg8Unorm) else { encoder.endEncoding(); return nil }
            encoder.setRenderPipelineState(camera)
            encoder.setFragmentTexture(CVMetalTextureGetTexture(y), index: 0)
            encoder.setFragmentTexture(CVMetalTextureGetTexture(c), index: 1)
            buffer.addCompletedHandler { _ in _ = (y, c, pixels) } // must live until the picture is drawn
        } else {
            encoder.setRenderPipelineState(pretend)
        }
        encoder.setFragmentBytes(&look, length: MemoryLayout<Look>.stride, index: 0)
        encoder.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: 3)
        encoder.endEncoding()
        return buffer
    }

    private func plane(_ pixels: CVPixelBuffer, _ i: Int, _ format: MTLPixelFormat) -> CVMetalTexture? {
        guard let cache else { return nil }
        var out: CVMetalTexture?
        CVMetalTextureCacheCreateTextureFromImage(nil, cache, pixels, nil, format, CVPixelBufferGetWidthOfPlane(pixels, i),
                                                  CVPixelBufferGetHeightOfPlane(pixels, i), i, &out)
        return out
    }
}
