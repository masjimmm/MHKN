import React, { useMemo } from 'react';
import { generateQrMatrix } from '../utils/documentLogic';

interface QrCodeSvgProps {
  payload: string;
  size?: number;
  label?: string;
}

export const QrCodeSvg: React.FC<QrCodeSvgProps> = ({
  payload,
  size = 104,
  label = 'TTD Barcode QR Direktur',
}) => {
  const matrix = useMemo(() => generateQrMatrix(payload), [payload]);
  const cells = matrix.length;

  return (
    <div className="inline-flex flex-col items-center gap-1.5 rounded-lg border border-slate-200 bg-white p-2.5">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${cells + 2} ${cells + 2}`}
        role="img"
        aria-label={label}
        className="block"
      >
        <rect width={cells + 2} height={cells + 2} fill="#ffffff" />
        {matrix.map((row, r) =>
          row.map((filled, c) =>
            filled ? (
              <rect
                key={`${r}-${c}`}
                x={c + 1}
                y={r + 1}
                width={1}
                height={1}
                fill="#0f172a"
              />
            ) : null
          )
        )}
      </svg>
      <span className="font-mono text-[10px] font-medium text-slate-600 text-center max-w-[140px] truncate">
        {payload}
      </span>
    </div>
  );
};
