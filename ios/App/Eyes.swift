import ARKit
import simd
import UIKit

/// One picture of the camera and where the phone was when it was taken.
struct Sight {
    var number = 0
    var time: TimeInterval
    var pose: simd_float4x4        // camera to room, turned the way the screen is held
    var projection: simd_float4x4
    var sure: Bool                 // the phone knows its place
    var anew = false               // the room has a new middle: what was known of the floor is void
    var levels: [Float]            // heights at which something flat was seen
    var light: SIMD3<Float>?       // mean colour of the picture, now and then
    var pixels: CVPixelBuffer?     // nil in the simulator, where a room is drawn instead
    var fit: CGAffineTransform     // screen to picture
}

protocol Eyes: AnyObject {
    var onSight: ((Sight) -> Void)? { get set }
    var onFail: ((String) -> Void)? { get set }
    var size: CGSize { get set }
    func start()
    func pause()
    func resume()
}

/// The phone's own AR.
final class RoomEyes: NSObject, Eyes, ARSessionDelegate {
    var onSight: ((Sight) -> Void)?
    var onFail: ((String) -> Void)?
    var size = CGSize(width: 1, height: 1)

    private let session = ARSession()
    private var running = false
    private var floors: [UUID: Float] = [:]
    private var count = 0
    private var hurriedSince: TimeInterval?
    private var wasSure = false
    private var lookingBackSince: TimeInterval?
    private var restarted = false

    private func configuration() -> ARWorldTrackingConfiguration {
        let c = ARWorldTrackingConfiguration()
        c.worldAlignment = .gravity
        c.planeDetection = [.horizontal]
        c.isLightEstimationEnabled = false
        return c
    }

    func start() {
        session.delegate = self
        session.delegateQueue = .main
        running = true
        session.run(configuration(), options: [.resetTracking, .removeExistingAnchors])
    }

    func pause() { if running { session.pause() } }
    func resume() { if running { lookingBackSince = nil; session.run(configuration()) } }

    func session(_ session: ARSession, didUpdate frame: ARFrame) {
        count += 1
        let camera = frame.camera
        let pose = camera.viewMatrix(for: .portrait).inverse
        var levels: [Float] = []
        if count % 4 == 0 {
            // A plane the phone calls a floor counts more than whatever lies in the middle of the picture.
            if let floor = floors.values.min() {
                levels.append(floor)
            } else {
                let forward = -SIMD3(pose.columns.2.x, pose.columns.2.y, pose.columns.2.z)
                let from = SIMD3(pose.columns.3.x, pose.columns.3.y, pose.columns.3.z)
                let query = ARRaycastQuery(origin: from, direction: forward, allowing: .estimatedPlane, alignment: .horizontal)
                levels += session.raycast(query).prefix(3).map { $0.worldTransform.columns.3.y }
            }
        }
        let certain = sure(camera.trackingState, at: frame.timestamp)
        let anew = restarted && certain
        if anew { restarted = false }
        onSight?(Sight(time: frame.timestamp, pose: pose,
                       projection: camera.projectionMatrix(for: .portrait, viewportSize: size, zNear: 0.05, zFar: 100),
                       sure: certain, anew: anew, levels: levels,
                       light: count % 15 == 1 ? RoomEyes.mean(frame.capturedImage) : nil,
                       pixels: frame.capturedImage,
                       fit: frame.displayTransform(for: .portrait, viewportSize: size).inverted()))
    }

    /// Whoever leaps aside is told "too fast" by the phone, though the place is still good for a moment.
    private func sure(_ state: ARCamera.TrackingState, at time: TimeInterval) -> Bool {
        switch state {
        case .normal:
            hurriedSince = nil; lookingBackSince = nil; wasSure = true
        case .limited(.excessiveMotion) where wasSure:
            let since = hurriedSince ?? time
            hurriedSince = since
            wasSure = time - since < 0.8
        case .limited(.relocalizing):
            // After a break the phone looks for the old room. In another room it never finds it: start anew.
            let since = lookingBackSince ?? time
            lookingBackSince = since
            wasSure = false
            if time - since > 6 {
                lookingBackSince = nil
                floors = [:]
                restarted = true
                session.run(configuration(), options: [.resetTracking, .removeExistingAnchors])
            }
        default:
            wasSure = false
        }
        return wasSure
    }

    private func note(_ anchors: [ARAnchor]) {
        for case let plane as ARPlaneAnchor in anchors {
            if ARPlaneAnchor.isClassificationSupported, case .floor = plane.classification {
                floors[plane.identifier] = (plane.transform * SIMD4(plane.center.x, plane.center.y, plane.center.z, 1)).y
            } else {
                floors[plane.identifier] = nil
            }
        }
    }
    func session(_ session: ARSession, didAdd anchors: [ARAnchor]) { note(anchors) }
    func session(_ session: ARSession, didUpdate anchors: [ARAnchor]) { note(anchors) }
    func session(_ session: ARSession, didRemove anchors: [ARAnchor]) { for a in anchors { floors[a.identifier] = nil } }
    func sessionShouldAttemptRelocalization(_ session: ARSession) -> Bool { true }
    func session(_ session: ARSession, didFailWithError error: Error) {
        running = false
        onFail?((error as? ARError)?.code == .cameraUnauthorized ? "camera-denied" : "camera-failed")
    }

    /// Mean colour from a few points of the picture; exact enough to light the monster like the room.
    static func mean(_ image: CVPixelBuffer) -> SIMD3<Float>? {
        guard CVPixelBufferGetPlaneCount(image) == 2, CVPixelBufferLockBaseAddress(image, .readOnly) == kCVReturnSuccess else { return nil }
        defer { CVPixelBufferUnlockBaseAddress(image, .readOnly) }
        guard let y = CVPixelBufferGetBaseAddressOfPlane(image, 0)?.assumingMemoryBound(to: UInt8.self),
              let c = CVPixelBufferGetBaseAddressOfPlane(image, 1)?.assumingMemoryBound(to: UInt8.self) else { return nil }
        let w = CVPixelBufferGetWidthOfPlane(image, 1), h = CVPixelBufferGetHeightOfPlane(image, 1)
        let rowY = CVPixelBufferGetBytesPerRowOfPlane(image, 0), rowC = CVPixelBufferGetBytesPerRowOfPlane(image, 1)
        var sum = SIMD3<Float>(repeating: 0), n: Float = 0
        for j in stride(from: h / 48, to: h, by: max(1, h / 24)) {
            for i in stride(from: w / 64, to: w, by: max(1, w / 32)) {
                let l = Float(y[2 * j * rowY + 2 * i]) / 255
                let b = Float(c[j * rowC + 2 * i]) / 255 - 0.5, r = Float(c[j * rowC + 2 * i + 1]) / 255 - 0.5
                let red: Float = l + 1.402 * r, green: Float = l - 0.3441 * b - 0.7141 * r, blue: Float = l + 1.772 * b
                sum += SIMD3<Float>(red, green, blue).clamped(lowerBound: SIMD3<Float>(repeating: 0), upperBound: SIMD3<Float>(repeating: 1))
                n += 1
            }
        }
        return n > 0 ? sum / n : nil
    }
}

#if targetEnvironment(simulator)
/// The simulator has no camera. Somebody walks slowly through a drawn room instead, so that everything
/// except the tracking itself can be tried.
final class PretendEyes: NSObject, Eyes {
    var onSight: ((Sight) -> Void)?
    var onFail: ((String) -> Void)?
    var size = CGSize(width: 1, height: 1)
    private var link: CADisplayLink?
    private var began: CFTimeInterval = 0
    private var count = 0
    var sway: Float = 0.12

    func start() {
        link = CADisplayLink(target: self, selector: #selector(tick))
        link?.add(to: .main, forMode: .common)
    }
    func pause() { link?.isPaused = true }
    func resume() { link?.isPaused = false }

    @objc private func tick(_ link: CADisplayLink) {
        if began == 0 { began = link.timestamp }
        count += 1
        let t = Float(link.timestamp - began)
        // Where a person would be: 1.4 m above a floor that lies at -1.4 for the phone.
        let yaw = sin(t * 0.9) * sway, eye = SIMD3<Float>(sin(t * 0.7) * sway, 0, 0)
        let turn = simd_quatf(angle: yaw, axis: [0, 1, 0]) * simd_quatf(angle: -0.45, axis: [1, 0, 0])
        var pose = simd_float4x4(turn)
        pose.columns.3 = SIMD4(eye, 1)
        let f = 1 / tan(Float(62) * .pi / 360), aspect = Float(size.width / max(size.height, 1)), n: Float = 0.05, r: Float = 100
        let deep: Float = (r + n) / (n - r), shift: Float = 2 * r * n / (n - r)
        let projection = simd_float4x4(SIMD4<Float>(f / aspect, 0, 0, 0), SIMD4<Float>(0, f, 0, 0),
                                       SIMD4<Float>(0, 0, deep, -1), SIMD4<Float>(0, 0, shift, 0))
        onSight?(Sight(time: link.timestamp, pose: pose, projection: projection, sure: t > 0.5,
                       levels: count % 4 == 0 ? [-1.4] : [], light: count % 15 == 1 ? [0.52, 0.47, 0.41] : nil, pixels: nil, fit: .identity))
    }
}
#endif
