/// <reference types="vite/client" />

// Declare lucide-react module exports for TypeScript
declare module 'lucide-react' {
  import { FC, SVGProps } from 'react'

  interface LucideIconProps extends SVGProps<SVGSVGElement> {
    size?: number | string
  }

  type IconComponent = FC<LucideIconProps>

  const Plus: IconComponent
  const Users: IconComponent
  const Pen: IconComponent
  const Trash2: IconComponent
  const Copy: IconComponent
  const LogOut: IconComponent
  const MoreVertical: IconComponent
  const MoreHorizontal: IconComponent
  const Mail: IconComponent
  const Lock: IconComponent
  const AlertCircle: IconComponent
  const User: IconComponent
  const GripVertical: IconComponent
  const ChevronDown: IconComponent
  const Check: IconComponent
  const X: IconComponent
  const Calendar: IconComponent
  const UserPlus: IconComponent

  // Default export for backward compatibility
  const _default: {
    Plus: IconComponent
    Users: IconComponent
    Pen: IconComponent
    Trash2: IconComponent
    Copy: IconComponent
    LogOut: IconComponent
    MoreVertical: IconComponent
    MoreHorizontal: IconComponent
    Mail: IconComponent
    Lock: IconComponent
    AlertCircle: IconComponent
    User: IconComponent
    GripVertical: IconComponent
    ChevronDown: IconComponent
    Check: IconComponent
    X: IconComponent
    Calendar: IconComponent
    UserPlus: IconComponent
  }

  export default _default

  // Named exports
  export {
    Plus,
    Users,
    Pen,
    Trash2,
    Copy,
    LogOut,
    MoreVertical,
    MoreHorizontal,
    Mail,
    Lock,
    AlertCircle,
    User,
    GripVertical,
    ChevronDown,
    Check,
    X,
    Calendar,
    UserPlus,
  }
}

interface ImportMeta {
  env: {
    readonly VITE_API_URL: string
    readonly VITE_WS_URL: string
  }
}