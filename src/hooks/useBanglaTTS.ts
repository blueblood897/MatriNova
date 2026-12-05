import { useEffect, useState } from "react";
export function useBanglaTTS() {
  const [speaking, setSpeaking] = useState(false),
    [fallback, setFallback] = useState(""),
    [, setVoiceTick] = useState(0);

  useEffect(() => {
    const synth = "speechSynthesis" in window ? window.speechSynthesis : null;
    const onVoicesChanged = () => setVoiceTick((t) => t + 1);
    synth?.addEventListener?.("voiceschanged", onVoicesChanged);
    return () => {
      synth?.removeEventListener?.("voiceschanged", onVoicesChanged);
      synth?.cancel();
    };
  }, []);

  const speak = (text: string) => {
    setFallback("");
    if (!("speechSynthesis" in window)) {
      setFallback(text);
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const voice = window.speechSynthesis
      .getVoices()
      .find((v) => /^bn([-_]|$)/i.test(v.lang));
    if (!voice) {
      setFallback(text);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = 0.86;
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => {
        setSpeaking(false);
        setFallback(text);
      };
      setSpeaking(true);
      window.speechSynthesis.speak(utterance);
    } catch {
      setSpeaking(false);
      setFallback(text);
    }
  };
  return { speak, speaking, fallback };
}
