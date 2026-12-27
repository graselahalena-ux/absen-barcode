import { useEffect, useRef } from 'react';
import QRCode from 'qrcode';

interface Props {
  value: string;
  size?: number;
  className?: string;
  darkColor?: string;
  onDataUrlReady?: (url: string) => void;
}

export function QRCodeCanvas({
  value,
  size = 240,
  className = '',
  darkColor = '#0f172a',
  onDataUrlReady,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !value) return;
    let active = true;
    QRCode.toCanvas(
      canvas,
      value,
      {
        width: size,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {
          dark: darkColor,
          light: '#ffffff',
        },
      },
      (err) => {
        if (!err && active && onDataUrlReady) {
          onDataUrlReady(canvas.toDataURL('image/png'));
        }
      }
    );
    return () => {
      active = false;
    };
  }, [value, size, darkColor, onDataUrlReady]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className={`block bg-white rounded-lg ${className}`}
      aria-label={`QR Code ${value}`}
    />
  );
}
