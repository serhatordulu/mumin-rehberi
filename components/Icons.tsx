
import { 
  Compass, 
  BookOpen, 
  Clock, 
  Moon, 
  Sun, 
  RefreshCcw, 
  ChevronRight, 
  ChevronLeft, 
  ChevronDown,
  MapPin, 
  Volume,
  Volume2, 
  Sparkles, 
  Send, 
  Loader2, 
  Hand, 
  Settings, 
  X, 
  Check, 
  Bell, 
  BellOff, 
  PenLine, 
  Layers, 
  Calendar, 
  Share2, 
  Copy, 
  Search, 
  Navigation, 
  Trash2, 
  AlertTriangle, 
  Star, 
  Plus, 
  User, 
  Award, 
  TrendingUp, 
  Target, 
  Medal, 
  Zap, 
  LayoutGrid, 
  RotateCcw, 
  RotateCw, 
  AlignRight, 
  Minus, 
  Type, 
  Book, 
  Download, 
  WifiOff, 
  Vibrate, 
  VibrateOff, 
  MessageCircle, 
  Grid, 
  Heart, 
  Shield, 
  Coins, 
  Brain, 
  CloudRain, 
  Trophy, 
  Smartphone,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ListMusic,
  Headphones,
  Music,
  ExternalLink,
  Calculator,
  Info,
  Baby,
  Eye,
  EyeOff,
  PlayCircle,
  StopCircle,
  Repeat,
  Map,
  Feather,
  Globe,
  Users,
  Lock,
  Crown,
  Sliders,
  BarChart3,
  PieChart,
  Activity,
  Bot,
  Flag,
  Upload,
  Bookmark,
  VolumeX,
  Camera,
  Wifi,
  HardDrive,
  Timer,
  History,
  Pin,
  CheckCircle2,
  ArrowRight,
  Image as ImageIcon
} from 'lucide-react';

const Mosque = (props: any) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={props.size || 24}
    height={props.size || 24}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={props.strokeWidth || 1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M20 20h2v2H2v-2h2v-7a8 8 0 0 1 16 0v7z" />
    <path d="M9 20v-3a3 3 0 0 1 6 0v3" />
    <path d="M12 5V2" />
    <path d="M12 2L10 4" />
    <path d="M12 2L14 4" />
  </svg>
);

const Tasbih = (props: any) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={props.size || 24}
    height={props.size || 24}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={props.strokeWidth || 1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <circle cx="12" cy="11" r="6.5" strokeDasharray="0.1 3.4" strokeLinecap="round" strokeWidth={props.strokeWidth ? Number(props.strokeWidth) + 0.6 : 2.3} />
    <path d="M12 17.5v2.5" />
    <path d="M10.5 22l1.5-2 1.5 2" />
  </svg>
);

const KaabaIcon = (props: any) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={props.size || 24}
    height={props.size || 24}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={props.strokeWidth || 1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <rect x="4" y="4" width="16" height="16" rx="2" />
    <path d="M4 9.5h16" />
    <path d="M14 20v-5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5" />
  </svg>
);

// --- ICON STYLE GUIDE ---
export const ICON_SIZES = {
  xs: 12,
  sm: 16,
  md: 20,
  lg: 22,
  xl: 28,
  xxl: 44
};

export const ICON_STROKE = {
  thin: 1.5,
  normal: 1.75,
  bold: 2,
  extraBold: 2.25
};

import { LucideProps } from 'lucide-react';

interface AppIconProps extends LucideProps {
  icon: React.ElementType;
  sizeName?: keyof typeof ICON_SIZES;
}

export const AppIcon: React.FC<AppIconProps> = ({ 
  icon: Icon, 
  sizeName = 'md', 
  strokeWidth, 
  size,
  ...props 
}) => {
  return (
    <Icon 
      size={size || ICON_SIZES[sizeName]} 
      strokeWidth={strokeWidth || ICON_STROKE.normal}
      {...props}
    />
  );
};

export { 
  Compass, 
  BookOpen, 
  Clock, 
  Moon, 
  Sun, 
  RefreshCcw, 
  ChevronRight, 
  ChevronLeft, 
  ChevronDown,
  MapPin, 
  Volume,
  Volume2, 
  Sparkles, 
  Send, 
  Loader2, 
  Hand, 
  Settings, 
  X, 
  Check, 
  Bell, 
  BellOff, 
  PenLine, 
  Layers, 
  Calendar, 
  Share2, 
  Copy, 
  Search, 
  Navigation, 
  Trash2, 
  AlertTriangle, 
  Star, 
  Plus, 
  User, 
  Award, 
  TrendingUp, 
  Target, 
  Medal, 
  Zap, 
  LayoutGrid, 
  RotateCcw, 
  RotateCw, 
  AlignRight, 
  Minus, 
  Type, 
  Book, 
  Download, 
  WifiOff, 
  Vibrate, 
  VibrateOff, 
  MessageCircle, 
  Grid, 
  Heart, 
  Shield, 
  Coins, 
  Brain, 
  CloudRain, 
  Trophy, 
  Smartphone,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ListMusic,
  Headphones,
  Music,
  ExternalLink,
  Calculator,
  Info,
  Baby,
  Eye,
  EyeOff,
  PlayCircle,
  StopCircle,
  Repeat,
  Map,
  Feather,
  Globe,
  Users,
  Lock,
  Crown,
  Sliders,
  BarChart3,
  PieChart,
  Activity,
  Bot,
  Flag,
  Upload,
  Bookmark,
  VolumeX,
  Camera,
  Wifi,
  HardDrive,
  Timer,
  History,
  Pin,
  CheckCircle2,
  ArrowRight,
  ImageIcon,
  Mosque,
  Tasbih,
  KaabaIcon
};