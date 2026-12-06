import { useCallback, useEffect, useRef, useState } from 'react';
import type { OrchardCharacter } from './characters';
import type { Version } from './game';

function clipUrl(version: Version, character: OrchardCharacter['id'], round: number, cell: number) {
  if (version === 'C') return null;
  const filename = version === 'A' ? `a-${cell}` : round === 0 ? 'b' : `b-${round}`;
  const path = character === 'farmer' ? `${filename}.wav` : `${character}/${filename}.mp3`;
  return `${import.meta.env.BASE_URL}voice/${path}`;
}

export function useCharacterVoice() {
  const audio = useRef<HTMLAudioElement>(null);
  const request = useRef(0);
  const [previewing, setPreviewing] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const player = audio.current;
    return () => {
      request.current += 1;
      player?.pause();
    };
  }, []);

  const stop = useCallback(() => {
    request.current += 1;
    audio.current?.pause();
    setPreviewing(false);
  }, []);

  const prepare = useCallback((version: Version, character: OrchardCharacter['id'], round: number, cell: number) => {
    const player = audio.current;
    if (!player) return;
    const url = clipUrl(version, character, round, cell);
    if (url && player.getAttribute('src') !== url) {
      player.src = url;
    } else if (!url && player.hasAttribute('src')) {
      player.removeAttribute('src');
      player.load();
    }
  }, []);

  const play = useCallback((version: Version, character: OrchardCharacter['id'], round: number, cell: number, preview = false) => {
    const player = audio.current;
    if (!player || version === 'C') return;
    const current = ++request.current;
    prepare(version, character, round, cell);
    player.currentTime = 0;
    setMessage('');
    setPreviewing(preview);
    void player.play().catch((error: unknown) => {
      if (request.current !== current) return;
      setPreviewing(false);
      setMessage(error instanceof DOMException && error.name === 'NotAllowedError'
        ? '瀏覽器阻擋了播放，請按「試聽」再試一次。'
        : '無法播放角色音檔，請重新整理後再試。');
    });
  }, [prepare]);

  function finishPreview() {
    if (audio.current?.ended) setPreviewing(false);
  }

  return { audio, play, prepare, stop, previewing, message, finishPreview, clearMessage: () => setMessage('') };
}
