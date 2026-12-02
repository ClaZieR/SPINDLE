using System.Text;
using System.Text.Json;
using NAudio.Dsp;
using NAudio.Wave;
using Windows.Media.Control;
using Windows.Storage.Streams;

Console.OutputEncoding = Encoding.UTF8;
Console.InputEncoding = Encoding.UTF8;

var manager = await GlobalSystemMediaTransportControlsSessionManager.RequestAsync();
string? lastTrackKey = null;
string? cachedThumbnailBase64 = null;
string? lastEmittedJson = null;

// Real-time WASAPI loopback audio analyzer (bass + voice energy 0..1)
float liveBass = 0f;
float liveVoice = 0f;

try
{
    var capture = new WasapiLoopbackCapture();
    const int fftSize = 1024;
    var fftBuffer = new Complex[fftSize];
    int fftPos = 0;
    int sampleRate = capture.WaveFormat.SampleRate;
    int channels = capture.WaveFormat.Channels;
    int bytesPerSample = capture.WaveFormat.BitsPerSample / 8;
    bool isFloat = capture.WaveFormat.Encoding == WaveFormatEncoding.IeeeFloat;

    capture.DataAvailable += (_, e) =>
    {
        if (e.BytesRecorded == 0) return;
        int frameBytes = bytesPerSample * channels;
        for (int i = 0; i + frameBytes <= e.BytesRecorded; i += frameBytes)
        {
            float sample = 0f;
            if (isFloat && bytesPerSample == 4)
            {
                sample = BitConverter.ToSingle(e.Buffer, i);
            }
            else if (bytesPerSample == 2)
            {
                sample = BitConverter.ToInt16(e.Buffer, i) / 32768f;
            }

            // Hann window
            double win = 0.5 * (1.0 - Math.Cos(2.0 * Math.PI * fftPos / (fftSize - 1)));
            fftBuffer[fftPos].X = (float)(sample * win);
            fftBuffer[fftPos].Y = 0f;
            fftPos++;

            if (fftPos >= fftSize)
            {
                fftPos = 0;
                FastFourierTransform.FFT(true, (int)Math.Log2(fftSize), fftBuffer);

                double bassSum = 0;
                int bassCount = 0;
                double voiceSum = 0;
                int voiceCount = 0;

                double binHz = (double)sampleRate / fftSize;
                for (int b = 1; b < fftSize / 2; b++)
                {
                    double freq = b * binHz;
                    double mag = Math.Sqrt(fftBuffer[b].X * fftBuffer[b].X + fftBuffer[b].Y * fftBuffer[b].Y);
                    if (freq >= 30 && freq <= 180)
                    {
                        bassSum += mag;
                        bassCount++;
                    }
                    else if (freq >= 300 && freq <= 3400)
                    {
                        voiceSum += mag;
                        voiceCount++;
                    }
                }

                float rawBass = bassCount > 0 ? (float)Math.Clamp((bassSum / bassCount) * 28.0, 0, 1) : 0f;
                float rawVoice = voiceCount > 0 ? (float)Math.Clamp((voiceSum / voiceCount) * 42.0, 0, 1) : 0f;

                liveBass = liveBass * 0.45f + rawBass * 0.55f;
                liveVoice = liveVoice * 0.45f + rawVoice * 0.55f;
            }
        }
    };

    capture.StartRecording();
}
catch (Exception ex)
{
    Console.Error.WriteLine($"WASAPI loopback unavailable: {ex.Message}");
}

// Fast 50ms audio energy emitter
_ = Task.Run(async () =>
{
    while (true)
    {
        try
        {
            var audioJson = JsonSerializer.Serialize(new
            {
                type = "audio",
                bass = Math.Round(liveBass, 3),
                voice = Math.Round(liveVoice, 3)
            });
            Console.WriteLine(audioJson);
        }
        catch { }
        await Task.Delay(50);
    }
});

// Background listener for playback control commands from Electron stdin
_ = Task.Run(async () =>
{
    while (true)
    {
        var line = await Console.In.ReadLineAsync();
        if (line is null) break;
        var cmd = line.Trim().ToLowerInvariant();
        var session = PickSession(manager);
        if (session is null) continue;

        try
        {
            switch (cmd)
            {
                case "play_pause":
                    await session.TryTogglePlayPauseAsync();
                    break;
                case "next":
                    await session.TrySkipNextAsync();
                    break;
                case "previous":
                    await session.TrySkipPreviousAsync();
                    break;
            }
        }
        catch
        {
            // Ignore transient WinRT control errors
        }
    }
});

while (true)
{
    try
    {
        var session = PickSession(manager);
        if (session is null)
        {
            var idleJson = JsonSerializer.Serialize(new
            {
                type = "media",
                active = false,
                source = (string?)null,
                status = "Stopped",
                title = "",
                artist = "",
                album = "",
                positionMs = 0L,
                durationMs = 0L,
                thumbnail = (string?)null
            });

            if (idleJson != lastEmittedJson)
            {
                Console.WriteLine(idleJson);
                lastEmittedJson = idleJson;
                lastTrackKey = null;
                cachedThumbnailBase64 = null;
            }
        }
        else
        {
            var mediaProps = await session.TryGetMediaPropertiesAsync();
            var playbackInfo = session.GetPlaybackInfo();
            var timeline = session.GetTimelineProperties();

            var title = mediaProps?.Title ?? "";
            var artist = mediaProps?.Artist ?? "";
            var album = mediaProps?.AlbumTitle ?? "";
            var status = playbackInfo?.PlaybackStatus.ToString() ?? "Unknown";
            var trackKey = $"{session.SourceAppUserModelId}|{title}|{artist}|{album}";

            bool trackChanged = trackKey != lastTrackKey;
            if (trackChanged)
            {
                lastTrackKey = trackKey;
                cachedThumbnailBase64 = await ReadThumbnailBase64Async(mediaProps?.Thumbnail);
            }

            long durationMs = (long)Math.Max(0, timeline.EndTime.TotalMilliseconds);
            double rawPosMs = timeline.Position.TotalMilliseconds;
            if (playbackInfo?.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing &&
                timeline.LastUpdatedTime != DateTimeOffset.MinValue)
            {
                var elapsed = (DateTimeOffset.UtcNow - timeline.LastUpdatedTime).TotalMilliseconds;
                if (elapsed > 0 && elapsed < 300000)
                {
                    rawPosMs += elapsed;
                }
            }

            long positionMs = (long)Math.Clamp(rawPosMs, 0, durationMs > 0 ? durationMs : double.MaxValue);

            var payload = new
            {
                type = "media",
                active = !string.IsNullOrWhiteSpace(title),
                source = session.SourceAppUserModelId,
                status,
                title,
                artist,
                album,
                positionMs,
                durationMs,
                thumbnail = trackChanged ? cachedThumbnailBase64 : "__KEEP__"
            };

            var json = JsonSerializer.Serialize(payload);
            if (trackChanged || json != lastEmittedJson)
            {
                Console.WriteLine(json);
                lastEmittedJson = json;
            }
        }
    }
    catch (Exception ex)
    {
        Console.Error.WriteLine($"GSMTC error: {ex.Message}");
    }

    await Task.Delay(250);
}

static GlobalSystemMediaTransportControlsSession? PickSession(GlobalSystemMediaTransportControlsSessionManager mgr)
{
    var sessions = mgr.GetSessions();
    if (sessions is null || sessions.Count == 0)
        return mgr.GetCurrentSession();

    foreach (var s in sessions)
    {
        if (s.SourceAppUserModelId.Contains("spotify", StringComparison.OrdinalIgnoreCase))
            return s;
    }

    return mgr.GetCurrentSession() ?? sessions[0];
}

static async Task<string?> ReadThumbnailBase64Async(IRandomAccessStreamReference? thumbRef)
{
    if (thumbRef is null) return null;
    try
    {
        using var stream = await thumbRef.OpenReadAsync();
        using var reader = new DataReader(stream.GetInputStreamAt(0));
        uint size = (uint)stream.Size;
        if (size == 0 || size > 5_000_000) return null;
        await reader.LoadAsync(size);
        var bytes = new byte[size];
        reader.ReadBytes(bytes);
        return $"data:{stream.ContentType};base64,{Convert.ToBase64String(bytes)}";
    }
    catch
    {
        return null;
    }
}
