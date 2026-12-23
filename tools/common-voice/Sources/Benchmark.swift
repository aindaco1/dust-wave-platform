import DustWaveSpeech
import Foundation

// The driver provides one private scratch directory for this run.
@main
struct Benchmark {
    struct Sample: Decodable {
        let audio: String
        let output: String
    }

    static func main() async {
        do {
            try await run()
        } catch {
            FileHandle.standardError.write(Data("Check the local model, audio and output directory.\n".utf8))
            exit(1)
        }
    }

    static func run() async throws {
        let args = CommandLine.arguments
        guard args.count == 3 else {
            FileHandle.standardError.write(Data("Usage: speech-benchmark MODEL_DIR REQUEST.json\n".utf8))
            exit(64)
        }
        let model = URL(fileURLWithPath: args[1], isDirectory: true)
        let request = URL(fileURLWithPath: args[2])
        let samples = try JSONDecoder().decode([Sample].self, from: Data(contentsOf: request))
        LocalSpeechOfflinePolicy.enforce()
        try ParakeetModelVerifier.validateV3(at: model)
        let transcriber = ParakeetTranscriber()
        try await transcriber.prepare(modelDirectory: model)
        for sample in samples {
            let result = try await transcriber.transcribe(URL(fileURLWithPath: sample.audio))
            let data = try JSONEncoder().encode(["text": result.text])
            try data.write(to: URL(fileURLWithPath: sample.output), options: .withoutOverwriting)
        }
        await transcriber.release()
    }
}
