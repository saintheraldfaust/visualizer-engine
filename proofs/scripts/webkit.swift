import AppKit
import Foundation
import WebKit

@MainActor
final class Loader: NSObject, WKNavigationDelegate {
    var loaded: CheckedContinuation<Void, Error>?
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        loaded?.resume()
        loaded = nil
    }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        loaded?.resume(throwing: error)
        loaded = nil
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        loaded?.resume(throwing: error)
        loaded = nil
    }
}

func emit(_ object: Any) throws {
    let output = try JSONSerialization.data(withJSONObject: object)
    FileHandle.standardOutput.write(output + Data([10]))
}

@main
struct WebKitSpike {
    @MainActor static func main() async throws {
        _ = NSApplication.shared
        NSApp.setActivationPolicy(.prohibited)
        let clock = ContinuousClock.now
        let loader = Loader()
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        let view = WKWebView(frame: NSRect(x: 0, y: 0, width: 1080, height: 1920), configuration: config)
        view.navigationDelegate = loader
        try await withCheckedThrowingContinuation { (resume: CheckedContinuation<Void, Error>) in
            loader.loaded = resume
            view.load(URLRequest(url: URL(string: CommandLine.arguments[1])!))
        }
        let agent = try await view.callAsyncJavaScript("await window.proofReady; return navigator.userAgent;", arguments: [:], in: nil, contentWorld: .page)
        let seconds = (ContinuousClock.now - clock).components
        try emit(["ready": true, "version": agent ?? "", "bootMs": seconds.seconds * 1000 + seconds.attoseconds / 1_000_000_000_000_000])
        while let raw = readLine(), let bytes = raw.data(using: .utf8) {
            do {
                let request = try JSONSerialization.jsonObject(with: bytes)
                let result = try await view.callAsyncJavaScript("return await window.runProof(options);", arguments: ["options": request], in: nil, contentWorld: .page)
                try emit(result ?? NSNull())
            } catch {
                try emit(["error": error.localizedDescription])
            }
        }
    }
}
