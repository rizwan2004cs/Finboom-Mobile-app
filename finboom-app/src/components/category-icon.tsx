// Category / asset-class / loan-type icons by the names stored in lib/constants.ts.

import {
  ArrowDownLeft, ArrowDownRight, ArrowLeftRight, ArrowUpLeft, ArrowUpRight, Award, Banknote, Bitcoin, Briefcase, Building2, Car, CircleDot, CreditCard, DollarSign, FileText, Film, Gem, Gift, Globe, Globe2, GraduationCap, Heart, Home, Landmark, Laptop, Lock, MoreHorizontal, Percent, PieChart, Plane, Receipt, RefreshCw, Repeat, Shield, ShieldCheck, ShieldPlus, ShoppingBag, ShoppingCart, SlidersHorizontal, Sparkles, Stethoscope, TrendingUp, Umbrella, User, UtensilsCrossed, Wallet, Zap,
  type LucideIcon,
} from "lucide-react-native"

const ICONS: Record<string, LucideIcon> = {
  ArrowDownLeft, ArrowDownRight, ArrowLeftRight, ArrowUpLeft, ArrowUpRight, Award, Banknote, Bitcoin, Briefcase, Building2, Car, CircleDot, CreditCard, DollarSign, FileText, Film, Gem, Gift, Globe, Globe2, GraduationCap, Heart, Home, Landmark, Laptop, Lock, MoreHorizontal, Percent, PieChart, Plane, Receipt, RefreshCw, Repeat, Shield, ShieldCheck, ShieldPlus, ShoppingBag, ShoppingCart, SlidersHorizontal, Sparkles, Stethoscope, TrendingUp, Umbrella, User, UtensilsCrossed, Wallet, Zap,
}

export function CategoryIcon({ name, size = 18, color }: { name?: string; size?: number; color: string }) {
  const Icon = (name && ICONS[name]) || MoreHorizontal
  return <Icon size={size} color={color} strokeWidth={1.7} />
}
