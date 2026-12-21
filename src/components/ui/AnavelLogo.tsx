import React from 'react';

interface AnavelLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-8',
  md: 'h-11',
  lg: 'h-14',
};

export const AnavelLogo: React.FC<AnavelLogoProps> = ({ size = 'md', className = '' }) => {
  return (
    <img
      src="/logo-anavel.png"
      alt="ANAVEL — Associação Nacional dos Revendedores de Veículos"
      className={`${SIZE_CLASSES[size]} w-auto object-contain select-none ${className}`}
      draggable={false}
    />
  );
};
