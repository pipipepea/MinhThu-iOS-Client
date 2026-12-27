import UIKit
import UniformTypeIdentifiers

final class ShareViewController: UIViewController, URLSessionTaskDelegate {
    private let host = UITextField()
    private let status = UILabel()
    private let send = UIButton(type: .system)
    private var files: [URL] = []
    private var folder: URL?
    private var session: URLSession?
    private var busy = false
    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        let title = UILabel()
        title.text = "Gửi đến PC · MinhThu"
        title.font = .preferredFont(forTextStyle: .title2)
        host.placeholder = "http://192.168.1.6:8444"
        host.text = UserDefaults.standard.string(forKey: "sharePC")
        host.keyboardType = .URL
        host.autocapitalizationType = .none
        host.autocorrectionType = .no
        host.borderStyle = .roundedRect
        status.numberOfLines = 0
        status.text = "Đang chuẩn bị tệp…"
        send.setTitle("Xác nhận PC và gửi", for: .normal)
        send.isEnabled = false
        send.addTarget(self, action: #selector(confirmSend), for: .touchUpInside)
        let cancel = UIButton(type: .system)
        cancel.setTitle("Đóng", for: .normal)
        cancel.addTarget(self, action: #selector(close), for: .touchUpInside)
        let stack = UIStackView(arrangedSubviews: [title, host, status, send, cancel])
        stack.axis = .vertical
        stack.spacing = 20
        stack.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor, constant: 24),
            stack.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor, constant: -24),
            stack.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 24),
            host.heightAnchor.constraint(equalToConstant: 48),
            send.heightAnchor.constraint(equalToConstant: 48)
        ])
        Task { await prepare() }
    }
    @MainActor private func prepare() async {
        do {
            let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
            try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            folder = dir
            let providers = (extensionContext?.inputItems as? [NSExtensionItem] ?? []).flatMap { $0.attachments ?? [] }
            guard !providers.isEmpty else { throw NSError(domain: "Share", code: 1) }
            for (index, provider) in providers.enumerated() {
                guard let type = provider.registeredTypeIdentifiers.first(where: { UTType($0)?.conforms(to: .data) == true }) else {
                    throw NSError(domain: "Share", code: 2)
                }
                let url: URL = try await withCheckedThrowingContinuation { continuation in
                    provider.loadFileRepresentation(forTypeIdentifier: type) { url, error in
                        guard let url = url else {
                            continuation.resume(throwing: error ?? NSError(domain: "Share", code: 3)); return
                        }
                        do {
                            let target = dir.appendingPathComponent("\(index)-\(url.lastPathComponent)")
                            let size = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
                            guard size <= 55 * 1024 * 1024 else { throw NSError(domain: "Share", code: 413) }
                            try FileManager.default.copyItem(at: url, to: target)
                            continuation.resume(returning: target)
                        } catch { continuation.resume(throwing: error) }
                    }
                }
                files.append(url)
            }
            status.text = "\(files.count) tệp sẵn sàng. Kiểm tra địa chỉ PC nhận trước khi gửi."
            send.isEnabled = true
        } catch {
            status.text = "Không chuẩn bị được tệp. Mỗi tệp tối đa 55 MB; hãy thử chia sẻ từ ứng dụng Tệp."
        }
    }
    @objc private func confirmSend() {
        guard !busy, let url = URL(string: host.text?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""),
              ["http", "https"].contains(url.scheme ?? ""), url.host != nil,
              url.user == nil, url.password == nil, url.query == nil, url.fragment == nil,
              url.path.isEmpty || url.path == "/" else {
            status.text = "Nhập địa chỉ PC gồm http:// hoặc https:// và cổng."; return
        }
        let alert = UIAlertController(title: "Gửi \(files.count) tệp?", message: "Máy nhận: \(url.absoluteString)", preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Hủy", style: .cancel))
        alert.addAction(UIAlertAction(title: "Gửi", style: .default) { _ in
            self.busy = true
            self.send.isEnabled = false
            self.host.isEnabled = false
            Task { await self.upload(to: url) }
        })
        present(alert, animated: true)
    }
    @MainActor private func upload(to base: URL) async {
        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest = 120
        let network = URLSession(configuration: config, delegate: self, delegateQueue: nil)
        session = network
        var count = 0
        do {
            for file in files {
                status.text = "Đang gửi tệp \(count + 1)/\(files.count)…"
                let boundary = UUID().uuidString
                let body = folder!.appendingPathComponent("upload.body")
                FileManager.default.createFile(atPath: body.path, contents: nil)
                let output = try FileHandle(forWritingTo: body)
                do {
                    let name = file.lastPathComponent.replacingOccurrences(of: "\"", with: "_").replacingOccurrences(of: "\r", with: "_").replacingOccurrences(of: "\n", with: "_")
                    let prefix = "--\(boundary)\r\nContent-Disposition: form-data; name=\"scope\"\r\n\r\npc\r\n--\(boundary)\r\nContent-Disposition: form-data; name=\"copyClipboard\"\r\n\r\n0\r\n--\(boundary)\r\nContent-Disposition: form-data; name=\"file\"; filename=\"\(name)\"\r\nContent-Type: application/octet-stream\r\n\r\n"
                    try output.write(contentsOf: Data(prefix.utf8))
                    let input = try FileHandle(forReadingFrom: file)
                    defer { try? input.close() }
                    while let chunk = try input.read(upToCount: 131072), !chunk.isEmpty { try output.write(contentsOf: chunk) }
                    try output.write(contentsOf: Data("\r\n--\(boundary)--\r\n".utf8))
                    try output.close()
                } catch { try? output.close(); throw error }
                var request = URLRequest(url: base.appendingPathComponent("api/transfer/upload"))
                request.httpMethod = "POST"
                request.setValue("multipart/form-data; boundary=\(boundary)", forHTTPHeaderField: "Content-Type")
                request.setValue("MinhThu-iOS-Share", forHTTPHeaderField: "User-Agent")
                let (data, response) = try await network.upload(for: request, fromFile: body)
                guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode),
                      let json = try JSONSerialization.jsonObject(with: data) as? [String: Any], json["ok"] as? Bool == true else {
                    throw NSError(domain: "Share", code: 4)
                }
                count += 1
            }
            UserDefaults.standard.set(base.absoluteString, forKey: "sharePC")
            status.text = "Đã gửi \(count) tệp đến \(base.host ?? "")."
        } catch {
            status.text = "Đã gửi \(count)/\(files.count) tệp. Quá trình gửi dừng: \(error.localizedDescription). Kiểm tra PC trước khi gửi lại để tránh trùng tệp."
        }
        network.finishTasksAndInvalidate()
        busy = false
    }
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
    @objc private func close() {
        session?.invalidateAndCancel()
        if let folder = folder { try? FileManager.default.removeItem(at: folder) }
        extensionContext?.completeRequest(returningItems: nil)
    }
}
