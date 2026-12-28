import Foundation
import WebKit

/// Hands the page its own files out of the app. Nothing is fetched from the net.
final class PageFiles: NSObject, WKURLSchemeHandler {
    static let scheme = "room"
    static let start = URL(string: "room://game/index.html")!

    private let folder = Bundle.main.resourceURL!.appendingPathComponent("web", isDirectory: true).standardizedFileURL
    private static let kinds = ["html": "text/html", "js": "text/javascript", "css": "text/css", "json": "application/json",
                                "webmanifest": "application/manifest+json", "glb": "model/gltf-binary", "png": "image/png",
                                "jpg": "image/jpeg", "webp": "image/webp"]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return task.didFailWithError(URLError(.badURL)) }
        let file = folder.appendingPathComponent(url.path).standardizedFileURL
        guard file.path.hasPrefix(folder.path + "/"), let data = try? Data(contentsOf: file, options: .mappedIfSafe) else {
            return task.didFailWithError(URLError(.fileDoesNotExist))
        }
        let kind = PageFiles.kinds[file.pathExtension.lowercased()] ?? "application/octet-stream"
        let head = ["Content-Type": kind, "Content-Length": String(data.count), "Cache-Control": "no-store"]
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: head)!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {} // every answer is given at once
}
