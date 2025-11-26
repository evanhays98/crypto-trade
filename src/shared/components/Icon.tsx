import React from 'react';
import * as FaIcons from 'react-icons/fa';
import * as MdIcons from 'react-icons/md';
import * as IoIcons from 'react-icons/io5';
import * as HiIcons from 'react-icons/hi';
import * as BiIcons from 'react-icons/bi';
import * as AiIcons from 'react-icons/ai';
import * as RiIcons from 'react-icons/ri';

const iconPacks = {
  fa: FaIcons,
  md: MdIcons,
  io: IoIcons,
  hi: HiIcons,
  bi: BiIcons,
  ai: AiIcons,
  ri: RiIcons,
};

export type TIconLib = keyof typeof iconPacks;

export interface IconProps {
  name: string; // e.g. 'FaPaperPlane', 'MdSend', etc.
  lib?: TIconLib; // e.g. 'fa', 'md', etc.
  size?: number | string;
  color?: string;
  className?: string;
}

export const Icon: React.FC<IconProps> = ({ name, lib, size = 20, color, className }) => {
  let IconComponent: React.ComponentType<any> | undefined;
  if (lib && iconPacks[lib]) {
    IconComponent = (iconPacks[lib] as any)[name];
  } else {
    // Try all packs if lib not specified
    for (const pack of Object.values(iconPacks)) {
      if (name in pack) {
        IconComponent = (pack as any)[name];
        break;
      }
    }
  }
  if (!IconComponent) return null;
  return <IconComponent size={size} color={color} className={className} />;
};

