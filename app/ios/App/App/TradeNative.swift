import UIKit
import ARKit
import SceneKit
import Capacitor

// The app's own view controller, so our native plugins get registered.
class TradeBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(ARMeasurePlugin())
        bridge?.registerPluginInstance(QuotePDFPlugin())
    }
}

// MARK: - AR tape measure (ARKit)

@objc(ARMeasurePlugin)
public class ARMeasurePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ARMeasurePlugin"
    public let jsName = "ARMeasure"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise)
    ]

    @objc func isAvailable(_ call: CAPPluginCall) {
        call.resolve(["available": ARWorldTrackingConfiguration.isSupported])
    }

    @objc func start(_ call: CAPPluginCall) {
        guard ARWorldTrackingConfiguration.isSupported else {
            call.reject("AR is not supported on this device")
            return
        }
        DispatchQueue.main.async {
            let vc = ARMeasureViewController()
            vc.modalPresentationStyle = .fullScreen
            vc.onFinish = { segments in call.resolve(["segments": segments]) }
            self.bridge?.viewController?.present(vc, animated: true)
        }
    }
}

final class ARMeasureViewController: UIViewController, ARSessionDelegate {
    var onFinish: (([Double]) -> Void)?

    private let sceneView = ARSCNView()
    private let reading = UILabel()
    private let hint = UILabel()
    private let dot = UIView()
    private var points: [simd_float3] = []
    private var pointNodes: [SCNNode] = []
    private var lineNodes: [SCNNode] = []
    private let liveLine = SCNNode()
    private var current: simd_float3?
    private var link: CADisplayLink?
    private let yellow = UIColor(red: 1, green: 0.8, blue: 0.1, alpha: 1)

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        sceneView.frame = view.bounds
        sceneView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        sceneView.automaticallyUpdatesLighting = false
        sceneView.session.delegate = self
        view.addSubview(sceneView)
        sceneView.scene.rootNode.addChildNode(liveLine)

        dot.frame = CGRect(x: 0, y: 0, width: 22, height: 22)
        dot.layer.cornerRadius = 11
        dot.layer.borderWidth = 3
        dot.layer.borderColor = UIColor.white.cgColor
        dot.isUserInteractionEnabled = false
        view.addSubview(dot)

        reading.font = .monospacedDigitSystemFont(ofSize: 34, weight: .bold)
        reading.textColor = .white
        reading.textAlignment = .center
        reading.text = "Find a surface"
        reading.adjustsFontSizeToFitWidth = true
        hint.font = .systemFont(ofSize: 16, weight: .medium)
        hint.textColor = .white
        hint.textAlignment = .center
        hint.numberOfLines = 0
        hint.text = "Move the phone slowly so it can see the wall or floor."

        let top = UIStackView(arrangedSubviews: [reading, hint])
        top.axis = .vertical
        top.spacing = 4
        top.translatesAutoresizingMaskIntoConstraints = false
        top.backgroundColor = UIColor.black.withAlphaComponent(0.45)
        top.layoutMargins = UIEdgeInsets(top: 12, left: 16, bottom: 12, right: 16)
        top.isLayoutMarginsRelativeArrangement = true
        top.layer.cornerRadius = 14
        view.addSubview(top)

        let add = makeButton("+", size: 40, action: #selector(addPoint))
        add.backgroundColor = yellow
        add.setTitleColor(.black, for: .normal)
        add.layer.cornerRadius = 38
        add.accessibilityLabel = "Drop point"
        let undo = makeButton("Undo", size: 18, action: #selector(undoPoint))
        let done = makeButton("Done", size: 18, action: #selector(finish))
        let bar = UIStackView(arrangedSubviews: [undo, add, done])
        bar.axis = .horizontal
        bar.alignment = .center
        bar.distribution = .equalCentering
        bar.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(bar)

        NSLayoutConstraint.activate([
            top.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 12),
            top.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 16),
            top.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -16),
            bar.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor, constant: -20),
            bar.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 32),
            bar.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -32),
            add.widthAnchor.constraint(equalToConstant: 76),
            add.heightAnchor.constraint(equalToConstant: 76),
            undo.widthAnchor.constraint(equalToConstant: 84),
            done.widthAnchor.constraint(equalToConstant: 84),
            undo.heightAnchor.constraint(equalToConstant: 48),
            done.heightAnchor.constraint(equalToConstant: 48)
        ])

        view.addGestureRecognizer(UITapGestureRecognizer(target: self, action: #selector(addPoint)))
    }

    private func makeButton(_ title: String, size: CGFloat, action: Selector) -> UIButton {
        let b = UIButton(type: .system)
        b.setTitle(title, for: .normal)
        b.titleLabel?.font = .systemFont(ofSize: size, weight: .bold)
        b.setTitleColor(.white, for: .normal)
        b.backgroundColor = UIColor.black.withAlphaComponent(0.55)
        b.layer.cornerRadius = 24
        b.translatesAutoresizingMaskIntoConstraints = false
        b.addTarget(self, action: action, for: .touchUpInside)
        return b
    }

    override func viewWillAppear(_ animated: Bool) {
        super.viewWillAppear(animated)
        let config = ARWorldTrackingConfiguration()
        config.planeDetection = [.horizontal, .vertical]
        if ARWorldTrackingConfiguration.supportsSceneReconstruction(.mesh) {
            config.sceneReconstruction = .mesh
        }
        sceneView.session.run(config)
        link = CADisplayLink(target: self, selector: #selector(tick))
        link?.add(to: .main, forMode: .common)
    }

    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        link?.invalidate()
        link = nil
        sceneView.session.pause()
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        dot.center = CGPoint(x: view.bounds.midX, y: view.bounds.midY)
    }

    // Raycast from the centre dot every frame.
    @objc private func tick() {
        let centre = CGPoint(x: sceneView.bounds.midX, y: sceneView.bounds.midY)
        var hit: simd_float3?
        if let q = sceneView.raycastQuery(from: centre, allowing: .estimatedPlane, alignment: .any),
           let r = sceneView.session.raycast(q).first {
            let t = r.worldTransform.columns.3
            hit = simd_float3(t.x, t.y, t.z)
        }
        current = hit
        dot.backgroundColor = hit == nil ? .clear : yellow.withAlphaComponent(0.6)

        liveLine.childNodes.forEach { $0.removeFromParentNode() }
        if let last = points.last, let h = hit {
            liveLine.addChildNode(line(from: last, to: h, alpha: 0.6))
            reading.text = mmText(simd_distance(last, h))
        } else if points.isEmpty {
            reading.text = hit == nil ? "Find a surface" : "Tap + at the start"
        }
    }

    @objc private func addPoint() {
        guard let p = current else { return }
        if let last = points.last {
            let l = line(from: last, to: p, alpha: 1)
            sceneView.scene.rootNode.addChildNode(l)
            lineNodes.append(l)
        }
        points.append(p)
        let s = SCNNode(geometry: SCNSphere(radius: 0.006))
        s.geometry?.firstMaterial?.diffuse.contents = yellow
        s.geometry?.firstMaterial?.lightingModel = .constant
        s.simdPosition = p
        sceneView.scene.rootNode.addChildNode(s)
        pointNodes.append(s)
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        hint.text = points.count == 1 ? "Now line up the dot with the end and tap + again." : "Keep going for more gaps, or tap Done."
    }

    @objc private func undoPoint() {
        guard !points.isEmpty else { return }
        points.removeLast()
        pointNodes.popLast()?.removeFromParentNode()
        while lineNodes.count > max(points.count - 1, 0) { lineNodes.popLast()?.removeFromParentNode() }
    }

    @objc private func finish() {
        var segs: [Double] = []
        if points.count > 1 {
            for i in 1..<points.count { segs.append(Double(simd_distance(points[i - 1], points[i]) * 1000)) }
        }
        let done = onFinish
        onFinish = nil
        dismiss(animated: true) { done?(segs) }
    }

    private func line(from a: simd_float3, to b: simd_float3, alpha: CGFloat) -> SCNNode {
        let d = simd_distance(a, b)
        let cyl = SCNCylinder(radius: 0.0025, height: CGFloat(d))
        cyl.firstMaterial?.diffuse.contents = yellow.withAlphaComponent(alpha)
        cyl.firstMaterial?.lightingModel = .constant
        let n = SCNNode(geometry: cyl)
        n.simdPosition = (a + b) / 2
        if d > 0.0001 {
            n.simdOrientation = simd_quatf(from: simd_float3(0, 1, 0), to: simd_normalize(b - a))
        }
        return n
    }

    private func mmText(_ metres: Float) -> String {
        let f = NumberFormatter()
        f.numberStyle = .decimal
        f.locale = Locale(identifier: "en_GB")
        f.maximumFractionDigits = 0
        return (f.string(from: NSNumber(value: (metres * 1000).rounded())) ?? "0") + " mm"
    }

    func session(_ session: ARSession, cameraDidChangeTrackingState camera: ARCamera) {
        switch camera.trackingState {
        case .limited(.insufficientFeatures): hint.text = "Too plain or too dark here. Add light or aim at an edge."
        case .limited(.excessiveMotion): hint.text = "Slow down a little."
        case .limited: hint.text = "Move the phone slowly so it can see the wall or floor."
        case .notAvailable: hint.text = "AR is not available right now."
        case .normal: if points.isEmpty { hint.text = "Line up the dot with the start and tap +." }
        }
    }

    // When the view controller is dismissed without Done (e.g. swiped), still return.
    deinit { onFinish?([]) }
}

// MARK: - Quote as a PDF, shared with the iPhone share sheet

@objc(QuotePDFPlugin)
public class QuotePDFPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "QuotePDFPlugin"
    public let jsName = "QuotePDF"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "share", returnType: CAPPluginReturnPromise)
    ]

    @objc func share(_ call: CAPPluginCall) {
        guard let html = call.getString("html"), !html.isEmpty else {
            call.reject("No quote to send")
            return
        }
        let name = call.getString("filename") ?? "Quote.pdf"
        DispatchQueue.main.async {
            let renderer = UIPrintPageRenderer()
            renderer.addPrintFormatter(UIMarkupTextPrintFormatter(markupText: html), startingAtPageAt: 0)
            let page = CGRect(x: 0, y: 0, width: 595.2, height: 841.8) // A4
            renderer.setValue(NSValue(cgRect: page), forKey: "paperRect")
            renderer.setValue(NSValue(cgRect: page.insetBy(dx: 42, dy: 48)), forKey: "printableRect")

            let data = NSMutableData()
            UIGraphicsBeginPDFContextToData(data, page, nil)
            renderer.prepare(forDrawingPages: NSRange(location: 0, length: renderer.numberOfPages))
            for i in 0..<renderer.numberOfPages {
                UIGraphicsBeginPDFPage()
                renderer.drawPage(at: i, in: UIGraphicsGetPDFContextBounds())
            }
            UIGraphicsEndPDFContext()

            let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
            do { try data.write(to: url, options: .atomic) } catch {
                call.reject("Could not save the PDF")
                return
            }
            guard let host = self.bridge?.viewController else { call.reject("No screen to share from"); return }
            let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            if let pop = sheet.popoverPresentationController {
                pop.sourceView = host.view
                pop.sourceRect = CGRect(x: host.view.bounds.midX, y: host.view.bounds.midY, width: 1, height: 1)
            }
            sheet.completionWithItemsHandler = { _, completed, _, _ in call.resolve(["shared": completed]) }
            host.present(sheet, animated: true)
        }
    }
}
