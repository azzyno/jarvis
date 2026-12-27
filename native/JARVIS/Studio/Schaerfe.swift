import CoreImage
import CoreImage.CIFilterBuiltins
import UIKit
#if !targetEnvironment(simulator)
import CoreMedia
import VideoToolbox
#endif

/// Hochauflösend ausgeben. Zuerst mit Apples eigener Nachschärfung für Bilder (VideoToolbox, ab iOS 26, rechnet auf dem Gerät), sonst mit einem sauberen Filter.
enum Schaerfe {
    enum Weg: String { case apple = "mit Apples Bildmodell vergrössert", filter = "mit einem Filter vergrössert", keiner = "schon gross genug" }
    /// Wie oft verdoppeln oder vervierfachen, damit die Kante reicht? Rein, unit-getestet.
    static func faktor(_ kante: Int, ziel: Int, moeglich: [Int]) -> Int? { guard kante < ziel else { return nil }; let F = moeglich.filter { $0 > 1 }.sorted(); return F.first { kante * $0 >= ziel } ?? F.last }
    static func vergroessere(_ u: UIImage, ziel: Int = 3000) async -> (UIImage, Weg) {
        guard let c = u.cgImage else { return (u, .keiner) }; let k = max(c.width, c.height); guard k < ziel else { return (u, .keiner) }
        #if !targetEnvironment(simulator)
        if let r = await apple(c, ziel: ziel) { return (r, .apple) }
        #endif
        let q = CIImage(cgImage: c), f = min(4, CGFloat(ziel) / CGFloat(k)), l = CIFilter.lanczosScaleTransform(); l.inputImage = q; l.scale = Float(f); l.aspectRatio = 1; let s = CIFilter.sharpenLuminance(); s.inputImage = l.outputImage; s.sharpness = 0.45; s.radius = 1.6
        guard let o = s.outputImage, let g = CIContext().createCGImage(o, from: CGRect(x: 0, y: 0, width: (CGFloat(c.width) * f).rounded(.down), height: (CGFloat(c.height) * f).rounded(.down))) else { return (u, .keiner) }; return (UIImage(cgImage: g), .filter)
    }
    #if !targetEnvironment(simulator)
    private static func apple(_ c: CGImage, ziel: Int) async -> UIImage? {
        typealias K = VTSuperResolutionScalerConfiguration
        guard K.isSupported, let f = faktor(max(c.width, c.height), ziel: ziel, moeglich: K.supportedScaleFactors), let k = K(frameWidth: c.width, frameHeight: c.height, scaleFactor: f, inputType: .image, usePrecomputedFlow: false, qualityPrioritization: .normal, revision: K.defaultRevision) else { return nil }
        if k.configurationModelStatus != .ready { let ok: Bool = await withCheckedContinuation { w in k.downloadConfigurationModel { e in w.resume(returning: e == nil) } }; guard ok, k.configurationModelStatus == .ready else { return nil } }
        func puffer(_ b: Int, _ h: Int, _ a: [String: any Sendable]) -> CVPixelBuffer? { var p: CVPixelBuffer?; let art = (a[kCVPixelBufferPixelFormatTypeKey as String] as? NSNumber)?.uint32Value ?? k.supportedPixelFormats.first ?? kCVPixelFormatType_32BGRA; CVPixelBufferCreate(nil, b, h, art, a as CFDictionary, &p); return p }
        guard let ein = puffer(c.width, c.height, k.sourcePixelBufferAttributes), let aus = puffer(c.width * f, c.height * f, k.destinationPixelBufferAttributes) else { return nil }
        let x = CIContext(); x.render(CIImage(cgImage: c), to: ein); let p = VTFrameProcessor()
        guard let q = VTFrameProcessorFrame(buffer: ein, presentationTimeStamp: .zero), let z = VTFrameProcessorFrame(buffer: aus, presentationTimeStamp: .zero), let w = VTSuperResolutionScalerParameters(sourceFrame: q, previousFrame: nil, previousOutputFrame: nil, opticalFlow: nil, submissionMode: .random, destinationFrame: z) else { return nil }
        do { try p.startSession(configuration: k); defer { p.endSession() }; try await p.process(parameters: w) } catch { return nil }
        let o = CIImage(cvPixelBuffer: aus); return x.createCGImage(o, from: o.extent).map { UIImage(cgImage: $0) }
    }
    #endif
}
