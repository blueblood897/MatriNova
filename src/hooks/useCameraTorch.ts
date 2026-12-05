import { useRef, useState, useEffect, useCallback } from "react";
export function useCameraTorch() {
  const videoRef = useRef<HTMLVideoElement>(null),
    streamRef = useRef<MediaStream | null>(null),
    recorder = useRef<MediaRecorder | null>(null),
    mounted = useRef(true),
    generation = useRef(0);
  const [active, setActive] = useState(false),
    [error, setError] = useState(""),
    [torch, setTorch] = useState<"off" | "on" | "unavailable">("off");
  const stop = useCallback(() => {
    generation.current++;
    if (recorder.current && recorder.current.state !== "inactive")
      recorder.current.stop();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setActive(false);
    setTorch("off");
  }, []);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stop();
    };
  }, [stop]);
  const start = async (flash = false) => {
    stop();
    setError("");
    const request = generation.current;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      if (!mounted.current || generation.current !== request) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setActive(true);
      if (flash) {
        const track = stream.getVideoTracks()[0];
        try {
          await track.applyConstraints({
            advanced: [{ torch: true } as MediaTrackConstraintSet],
          });
          const settings = track.getSettings() as MediaTrackSettings & {
            torch?: boolean;
          };
          setTorch(settings.torch ? "on" : "unavailable");
        } catch {
          setTorch("unavailable");
        }
      }
    } catch {
      setError(
        "ক্যামেরা চালু হয়নি। অনুমতি দিন, HTTPS ব্যবহার করুন, অথবা ডেমো / আপলোড বেছে নিন।",
      );
    }
  };
  const capture = (): Promise<Blob> =>
    new Promise((resolve, reject) => {
      const video = videoRef.current;
      if (!video?.videoWidth) return reject(new Error("Camera not ready"));
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext("2d")!.drawImage(video, 0, 0);
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Capture failed"))),
        "image/jpeg",
        0.85,
      );
    });
  const record = () => {
    if (!streamRef.current || !window.MediaRecorder)
      throw new Error("এই ব্রাউজারে ভিডিও রেকর্ডিং নেই। ভিডিও আপলোড করুন।");
    const mediaRecorder = new MediaRecorder(streamRef.current);
    recorder.current = mediaRecorder;
    const chunks: Blob[] = [];
    const finished = new Promise<Blob>((resolve, reject) => {
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      mediaRecorder.onerror = () => reject(new Error("ভিডিও রেকর্ডিং ব্যর্থ।"));
      mediaRecorder.onstop = () =>
        resolve(new Blob(chunks, { type: mediaRecorder.mimeType }));
    });
    // A recorder can fail before the countdown finishes; consume the early
    // rejection while preserving it for the caller awaiting finish().
    void finished.catch(() => {});
    mediaRecorder.start();
    return {
      finish: () => {
        if (mediaRecorder.state !== "inactive") mediaRecorder.stop();
        return finished;
      },
      pause: () => {
        if (mediaRecorder.state === "recording") mediaRecorder.pause();
      },
      resume: () => {
        if (mediaRecorder.state === "paused") mediaRecorder.resume();
      },
    };
  };
  return { videoRef, active, error, torch, start, stop, capture, record };
}
