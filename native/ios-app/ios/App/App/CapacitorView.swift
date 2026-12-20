import SwiftUI
import Capacitor
import AVFoundation
import MediaPlayer

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        TurnUpBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// Registers Turn Up Music's own native plugin with the web app.
class TurnUpBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(NowPlayingPlugin())
    }
}

/// Puts the current station on the lock screen, in Control Center, on AirPods, CarPlay's Now Playing
/// and the Apple Watch, and sends the play / pause / next / previous buttons back to the web app.
@objc(NowPlayingPlugin)
public class NowPlayingPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NowPlayingPlugin"
    public let jsName = "NowPlaying"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise)
    ]

    private var commandsReady = false
    private var artworkURL: String?
    private var artwork: MPMediaItemArtwork?

    @objc func update(_ call: CAPPluginCall) {
        let title = call.getString("title") ?? "Turn Up Music"
        let artist = call.getString("artist") ?? ""
        let album = call.getString("album") ?? "Turn Up Music"
        let art = call.getString("artwork") ?? ""
        let playing = call.getBool("playing") ?? true
        DispatchQueue.main.async {
            self.setUpCommands()
            AudioSessionSetup.activate()
            if art != self.artworkURL { self.artworkURL = art; self.artwork = nil; self.loadArtwork(art) }
            var info: [String: Any] = [
                MPMediaItemPropertyTitle: title,
                MPMediaItemPropertyArtist: artist,
                MPMediaItemPropertyAlbumTitle: album,
                MPNowPlayingInfoPropertyIsLiveStream: true,
                MPNowPlayingInfoPropertyPlaybackRate: playing ? 1.0 : 0.0
            ]
            if let a = self.artwork { info[MPMediaItemPropertyArtwork] = a }
            MPNowPlayingInfoCenter.default().nowPlayingInfo = info
            MPNowPlayingInfoCenter.default().playbackState = playing ? .playing : .paused
        }
        call.resolve()
    }

    @objc func clear(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
            MPNowPlayingInfoCenter.default().playbackState = .stopped
        }
        call.resolve()
    }

    private func loadArtwork(_ link: String) {
        guard let url = URL(string: link), url.scheme == "https" else { return }
        URLSession.shared.dataTask(with: url) { data, _, _ in
            guard let data = data, let image = UIImage(data: data) else { return }
            DispatchQueue.main.async {
                guard self.artworkURL == link else { return }
                let art = MPMediaItemArtwork(boundsSize: image.size) { _ in image }
                self.artwork = art
                var info = MPNowPlayingInfoCenter.default().nowPlayingInfo ?? [:]
                info[MPMediaItemPropertyArtwork] = art
                MPNowPlayingInfoCenter.default().nowPlayingInfo = info
            }
        }.resume()
    }

    private func setUpCommands() {
        guard !commandsReady else { return }
        commandsReady = true
        let center = MPRemoteCommandCenter.shared()
        let send: (String) -> MPRemoteCommandHandlerStatus = { [weak self] action in
            self?.notifyListeners("command", data: ["action": action])
            return .success
        }
        center.playCommand.addTarget { _ in send("play") }
        center.pauseCommand.addTarget { _ in send("pause") }
        center.stopCommand.addTarget { _ in send("pause") }
        center.togglePlayPauseCommand.addTarget { _ in send("toggle") }
        center.nextTrackCommand.addTarget { _ in send("next") }
        center.previousTrackCommand.addTarget { _ in send("previous") }
        // Live radio can't be scrubbed or skipped by seconds
        center.changePlaybackPositionCommand.isEnabled = false
        center.skipForwardCommand.isEnabled = false
        center.skipBackwardCommand.isEnabled = false
        center.seekForwardCommand.isEnabled = false
        center.seekBackwardCommand.isEnabled = false
    }
}

/// Lets the radio keep playing with the screen locked, the app in the background, or the ringer switch on silent.
enum AudioSessionSetup {
    static func activate() {
        let session = AVAudioSession.sharedInstance()
        // Voice chat and karaoke switch the session to record mode on their own; leave that alone
        guard session.category != .playAndRecord else { return }
        try? session.setCategory(.playback, mode: .default, policy: .longFormAudio, options: [])
        try? session.setActive(true)
    }
}
