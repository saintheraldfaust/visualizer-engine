import AppKit
import CoreGraphics
import Foundation

let output = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let iconset = output.appendingPathComponent("VI.iconset", isDirectory: true)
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
    context.setFillColor(red: 0, green: 0, blue: 0, alpha: 1)
    context.addPath(CGPath(
        roundedRect: CGRect(x: 1, y: 1, width: 30, height: 30),
        cornerWidth: 7,
        cornerHeight: 7,
        transform: nil
    ))
    context.fillPath()
    // Draw each glyph on the device grid. Use a narrower V at 16 px.
    let glyphs = size == 16 ? [
        "##..##.#####",
        "##..##.#####",
        "##..##...#..",
        "##..##...#..",
        "##..##...#..",
        ".####....#..",
        ".####..#####",
        "..##...#####"
    ] : [
        "##...##.#####",
        "##...##.#####",
        "##...##..###.",
        "##...##..###.",
        "##...##..###.",
        "##...##..###.",
        ".##.##...###.",
        ".##.##...###.",
        "..###...#####",
        "..###...#####"
    ]
    let unit = CGFloat(32) / 16
    let left = (32 - unit * CGFloat(glyphs[0].count)) / 2
    let top = (32 - unit * CGFloat(glyphs.count)) / 2
    context.setShouldAntialias(false)
    context.setFillColor(red: 1, green: 1, blue: 1, alpha: 1)
    for (row, line) in glyphs.enumerated() {
        for (column, pixel) in line.enumerated() where pixel == "#" {
            context.fill(CGRect(x: left + CGFloat(column) * unit, y: top + CGFloat(row) * unit,
                                width: unit, height: unit))
        }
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
