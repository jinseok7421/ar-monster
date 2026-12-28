import Foundation

/// Keeps the pets in a file of the app. Unlike the storage of a web page it is part of the phone's backup
/// and is never cleared away by the system.
final class Keeper {
    private let file: URL
    private let spare: URL

    init(folder: URL = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]) {
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        file = folder.appendingPathComponent("save.json")
        spare = folder.appendingPathComponent("save-before.json")
        // What was sound when the app opened stays beside the file until the next time.
        if let text = Keeper.sound(file) { try? Data(text.utf8).write(to: spare, options: .atomic) }
    }

    private static func sound(_ url: URL) -> String? {
        guard let data = try? Data(contentsOf: url),
              (try? JSONSerialization.jsonObject(with: data)) is [String: Any] else { return nil }
        return String(data: data, encoding: .utf8)
    }

    func read() -> String? { Keeper.sound(file) ?? Keeper.sound(spare) }

    @discardableResult
    func write(_ text: String) -> Bool {
        guard (try? JSONSerialization.jsonObject(with: Data(text.utf8))) is [String: Any] else { return false }
        do { try Data(text.utf8).write(to: file, options: .atomic); return true } catch { return false }
    }
}
