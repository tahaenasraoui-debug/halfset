import ExpoModulesCore
import ImageIO
import UIKit
import Vision

public class TextReaderModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TextReader")

    // Runs off the main thread. Vision works fully on the device.
    AsyncFunction("read") { (url: URL, words: [String]) -> [[String: Any]] in
      let data = try Data(contentsOf: url)
      guard let image = UIImage(data: data)?.cgImage else { throw UnreadableImage() }
      let request = VNRecognizeTextRequest()
      request.recognitionLevel = .accurate
      request.usesLanguageCorrection = false
      request.recognitionLanguages = ["en-US"]
      request.customWords = words
      try VNImageRequestHandler(cgImage: image, options: [:]).perform([request])
      let w = Double(image.width), h = Double(image.height)
      return (request.results ?? []).compactMap { line in
        guard let best = line.topCandidates(1).first else { return nil }
        let b = line.boundingBox // 0 to 1, measured from the bottom left
        return ["text": best.string, "x": b.minX * w, "y": (1 - b.maxY) * h, "w": b.width * w, "h": b.height * h]
      }
    }
  }
}

internal final class UnreadableImage: Exception, @unchecked Sendable {
  override var reason: String { "The picture could not be opened" }
}
