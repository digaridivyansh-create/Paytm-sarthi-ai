import React, { useState } from 'react';
import { ImageOff } from 'lucide-react';

interface FeatureImageProps {
  src: string;
  alt: string;
  className?: string;
  aspectClassName?: string;
  overlayGradient?: string;
  children?: React.ReactNode;
}

export const FeatureImage: React.FC<FeatureImageProps> = ({
  src,
  alt,
  className = '',
  aspectClassName = 'aspect-[4/3]',
  overlayGradient,
  children,
}) => {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-[#EEF6FC] via-[#E2EFFA] to-[#D6E8F8] ${aspectClassName} ${className}`}
    >
      {!failed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-[#002970]/70">
          <ImageOff className="w-6 h-6 mb-1.5 text-[#00BAF2]" />
          <span className="text-xs font-medium">{alt}</span>
        </div>
      )}
      {overlayGradient && <div className={`absolute inset-0 pointer-events-none ${overlayGradient}`} />}
      {children}
    </div>
  );
};
