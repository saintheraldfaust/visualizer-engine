import AppKit
import CoreGraphics
import Foundation

let output = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let iconset = output.appendingPathComponent("SplitFrame.iconset", isDirectory: true)
try FileManager.default.createDirectory(at: iconset, withIntermediateDirectories: true)

func render(size: Int, at file: URL) throws {
    guard let context = CGContext(
        data: nil,
        width: size,
        height: size,
        bitsPerComponent: 8,
        bytesPerRow: size * 4,
        space: CGColorSpace(name: CGColorSpace.sRGB)!,
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    ) else {
        throw CocoaError(.fileWriteUnknown)
    }
    context.translateBy(x: 0, y: CGFloat(size))
    context.scaleBy(x: CGFloat(size) / 32, y: -CGFloat(size) / 32)
    context.setFillColor(red: 242.0 / 255, green: 199.0 / 255, blue: 52.0 / 255, alpha: 1)
    context.addPath(CGPath(
        roundedRect: CGRect(x: 1, y: 1, width: 30, height: 30),
        cornerWidth: 7,
        cornerHeight: 7,
        transform: nil
    ))
    context.fillPath()
    context.setFillColor(red: 32.0 / 255, green: 26.0 / 255, blue: 16.0 / 255, alpha: 1)
    let parts: [[CGPoint]] = [
        [.init(x: 6, y: 7), .init(x: 23, y: 7), .init(x: 23, y: 12), .init(x: 13, y: 12), .init(x: 13, y: 19), .init(x: 6, y: 19)],
        [.init(x: 10, y: 25), .init(x: 10, y: 20), .init(x: 19, y: 20), .init(x: 19, y: 14), .init(x: 26, y: 14), .init(x: 26, y: 25)]
    ]
    for part in parts {
        context.addLines(between: part)
        context.closePath()
        context.fillPath()
    }
    guard let image = context.makeImage(),
          let bytes = NSBitmapImageRep(cgImage: image).representation(using: .png, properties: [:]) else {
        throw CocoaError(.fileWriteUnknown)
    }
    try bytes.write(to: file)
}

for dimension in [16, 32, 128, 256, 512] {
    try render(size: dimension, at: iconset.appendingPathComponent("icon_\(dimension)x\(dimension).png"))
    try render(size: dimension * 2, at: iconset.appendingPathComponent("icon_\(dimension)x\(dimension)@2x.png"))
}
try render(size: 512, at: output.appendingPathComponent("icon.png"))
