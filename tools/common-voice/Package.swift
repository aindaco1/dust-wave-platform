// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "CommonVoiceBenchmark",
    platforms: [.macOS(.v15)],
    dependencies: [.package(path: "../../native")],
    targets: [.executableTarget(
        name: "speech-benchmark",
        dependencies: [.product(name: "DustWaveSpeech", package: "native")],
        path: "Sources"
    )]
)
