import ARKit
import AVFoundation
import UIKit
import WebKit

/// The camera below, the game as a clear page above it.
///
/// The page answers every sight with its number once it has drawn the monster for it. Only then is that
/// camera picture shown, so that monster and room always belong to the same moment and nothing swims.
final class RoomViewController: UIViewController {
    private let keeper = Keeper()
    private let picture = CameraPicture.make()
    private var web: WKWebView!
    private var eyes: Eyes?
    private var asked = false
    private var number = 0
    private var drawn = 0
    private var waiting: [Sight] = [] // sent to the page, not drawn yet
    private var shown: Sight?
    private var pages = 0 // how often the page has begun
    private var levels: [Float] = [] // seen since the last picture that was sent; none may get lost with a picture left out
    private var light: SIMD3<Float>?
    private var elsewhere = false // the phone has started its room anew
    private let soft = UIImpactFeedbackGenerator(style: .light)
    private let hard = UIImpactFeedbackGenerator(style: .heavy)

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { false }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { [.bottom] } // the pet's buttons are down there
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .portrait }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0x11 / 255, green: 0x0d / 255, blue: 0x18 / 255, alpha: 1)
        if let picture {
            picture.isHidden = true
            fill(picture)
        }
        makePage()
        NotificationCenter.default.addObserver(self, selector: #selector(keyboardGone), name: UIResponder.keyboardDidHideNotification, object: nil)
    }

    /// The system pushes the page up for the keyboard and does not always put it back.
    @objc private func keyboardGone() { web.scrollView.contentOffset = .zero }

    private func fill(_ child: UIView) {
        child.frame = view.bounds
        child.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(child)
    }

    private func makePage() {
        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(PageFiles(), forURLScheme: PageFiles.scheme)
        configuration.websiteDataStore = .nonPersistent() // the pets are kept by the app itself
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.allowsInlineMediaPlayback = true
        configuration.userContentController.addScriptMessageHandler(Postman(self), contentWorld: .page, name: "room")
        configuration.userContentController.addUserScript(greeting())
        web = WKWebView(frame: .zero, configuration: configuration)
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.backgroundColor = .clear
        web.scrollView.isScrollEnabled = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.allowsLinkPreview = false
        web.navigationDelegate = self
        #if DEBUG
        web.isInspectable = true
        #endif
        fill(web)
        web.load(URLRequest(url: PageFiles.start))
    }

    /// What the page knows before its first line runs.
    private func greeting() -> WKUserScript {
        var known: [String: Any] = ["version": Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? ""]
        if let save = keeper.read() { known["save"] = save }
        let data = (try? JSONSerialization.data(withJSONObject: known)) ?? Data("{}".utf8)
        return WKUserScript(source: "window.__app = \(String(decoding: data, as: UTF8.self))", injectionTime: .atDocumentStart, forMainFrameOnly: true)
    }

    private func greet() {
        let scripts = web.configuration.userContentController
        scripts.removeAllUserScripts()
        scripts.addUserScript(greeting())
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        eyes?.size = view.bounds.size
    }

    // ---- what the page asks for ----

    fileprivate func answer(_ message: [String: Any], _ reply: @escaping @MainActor @Sendable (Any?, String?) -> Void) {
        switch message["what"] as? String {
        case "drawn":
            reveal(message["n"] as? Int ?? 0)
            reply(nil, nil)
        case "save":
            let kept = keeper.write(message["text"] as? String ?? "")
            greet() // whatever opens next begins with this
            reply(kept, nil)
        case "buzz":
            (message["long"] as? Bool == true ? hard : soft).impactOccurred()
            reply(nil, nil)
        case "camera":
            openCamera(reply)
        case "copy":
            UIPasteboard.general.string = message["text"] as? String
            reply(true, nil)
        case "share":
            share(message, reply)
        case "still":
            let found = waiting.first { $0.number == message["n"] as? Int } ?? shown
            guard let sight = found, let jpeg = picture?.still(sight)?.jpegData(compressionQuality: 0.92) else { return reply(nil, "no picture") }
            reply(jpeg.base64EncodedString(), nil)
        case "settings":
            if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
            reply(nil, nil)
        #if targetEnvironment(simulator)
        case "log":
            NSLog("ROOM %@", message["text"] as? String ?? "")
            reply(nil, nil)
        #endif
        default:
            reply(nil, "unknown")
        }
    }

    private func openCamera(_ reply: @escaping @MainActor @Sendable (Any?, String?) -> Void) {
        guard picture != nil else { return reply(nil, "camera-failed") }
        #if targetEnvironment(simulator)
        begin(PretendEyes())
        reply(true, nil)
        #else
        guard ARWorldTrackingConfiguration.isSupported else { return reply(nil, "no-ar") }
        let page = pages
        AVCaptureDevice.requestAccess(for: .video) { granted in
            DispatchQueue.main.async {
                guard page == self.pages else { return reply(nil, "gone") } // asked by a page that is no more
                guard granted else { return reply(nil, "camera-denied") }
                self.begin(RoomEyes())
                reply(true, nil)
            }
        }
        #endif
    }

    private func begin(_ eyes: Eyes) {
        guard self.eyes == nil else { return }
        self.eyes = eyes
        eyes.size = view.bounds.size
        eyes.onSight = { [weak self] in self?.send($0) }
        eyes.onFail = { [weak self] why in
            self?.web.evaluateJavaScript("window.__room && __room.fail('\(why)')")
        }
        picture?.isHidden = false
        UIApplication.shared.isIdleTimerDisabled = true
        eyes.start()
    }

    private func share(_ message: [String: Any], _ reply: @escaping @MainActor @Sendable (Any?, String?) -> Void) {
        var things: [Any] = []
        if let text = message["text"] as? String { things.append(text) }
        if let jpeg = message["jpeg"] as? String, let data = Data(base64Encoded: jpeg), let image = UIImage(data: data) { things.append(image) }
        guard !things.isEmpty, presentedViewController == nil else { return reply(false, nil) }
        let sheet = UIActivityViewController(activityItems: things, applicationActivities: nil)
        var answered = false // a sheet may report twice, a page may be answered only once
        sheet.completionWithItemsHandler = { _, done, _, _ in
            if answered { return }
            answered = true
            reply(done, nil)
        }
        present(sheet, animated: true)
    }

    // ---- the pictures ----

    private func send(_ sight: Sight) {
        levels = Array((levels + sight.levels).suffix(40))
        light = sight.light ?? light
        if sight.anew { elsewhere = true; levels = sight.levels }
        waiting.removeAll { sight.time - $0.time > 3 } // never answered
        guard waiting.count < 2 else { return } // the page is behind: leave this one out
        number += 1
        let n = number
        var numbered = sight
        numbered.number = n
        waiting.append(numbered)
        defer { levels = []; light = nil; elsewhere = false }
        func list(_ m: simd_float4x4) -> String {
            [m.columns.0, m.columns.1, m.columns.2, m.columns.3].flatMap { [$0.x, $0.y, $0.z, $0.w] }.map(plain).joined(separator: ",")
        }
        func plain(_ v: Float) -> String { v.isFinite ? String(v) : "0" }
        let colour = light.map { "[\(plain($0.x)),\(plain($0.y)),\(plain($0.z))]" } ?? "null"
        let heights = levels.map(plain).joined(separator: ",")
        web.evaluateJavaScript("window.__room ? (__room.see(\(n),\(sight.time),[\(list(sight.pose))],[\(list(sight.projection))],\(sight.sure),[\(heights)],\(colour),\(elsewhere)),1) : 0") { [weak self] answer, error in
            // Nobody there yet, or the page failed at it: show the room alone rather than nothing.
            if error != nil || answer as? Int != 1 { self?.reveal(n) }
        }
    }

    private func reveal(_ n: Int) {
        guard let sight = waiting.last(where: { $0.number <= n }) else { return }
        waiting.removeAll { $0.number <= n }
        drawn += 1
        shown = sight
        picture?.show(sight)
    }

    // ---- coming and going ----

    func hold() { eyes?.pause(); aside() }
    func goOn() { waiting.removeAll(); eyes?.resume(); aside() }
    /// The page is not hidden by a banner or the control centre, so it has to be told: the fight waits until the player is back.
    private func aside() { if eyes != nil { web.evaluateJavaScript("window.__room && __room.aside()") } }
}

extension RoomViewController: WKNavigationDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor @Sendable (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url?.scheme == PageFiles.scheme ? .allow : .cancel)
    }

    /// The page starts over: after "try again", or when the system took its memory away.
    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        pages += 1
        eyes?.pause()
        eyes = nil
        waiting = []
        levels = []
        light = nil
        shown = nil
        picture?.isHidden = true
        UIApplication.shared.isIdleTimerDisabled = false
        greet()
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.load(URLRequest(url: PageFiles.start)) }

    #if targetEnvironment(simulator)
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        // The tests on the build machine play through this: SIMCTL_CHILD_ROOM_SCRIPT holds the moves.
        guard let script = ProcessInfo.processInfo.environment["ROOM_SCRIPT"] else { return }
        // Not callAsyncJavaScript: that one ties the app to a part only iOS 26 has, and on iOS 18 it would not even open.
        let say = "webkit.messageHandlers.room.postMessage({ what: 'log', text })"
        webView.evaluateJavaScript("{ const say = (text) => \(say); (async () => {\n\(script)\n})().then((v) => say('success ' + v), (e) => say('failure ' + e)) }; 0")
    }
    #endif
}

/// Keeps the page from holding on to the view controller.
private final class Postman: NSObject, WKScriptMessageHandlerWithReply {
    private weak var room: RoomViewController?
    init(_ room: RoomViewController) { self.room = room }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping @MainActor @Sendable (Any?, String?) -> Void) {
        guard let room, let body = message.body as? [String: Any] else { return replyHandler(nil, "gone") }
        room.answer(body, replyHandler)
    }
}
