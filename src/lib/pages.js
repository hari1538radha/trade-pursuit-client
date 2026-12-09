// Every page in the app menu, with who can open it. My pages (toggles) and the menus read this list.
import { Sun, LayoutGrid, BookOpen, IndianRupee, Newspaper, Target, BarChart3, Building2, Trophy, Activity, LineChart, Gem, Sigma, NotebookPen, GraduationCap, HandCoins, Wallet, HeartPulse, Users, KeyRound, ListChecks, ShieldCheck, Scale, Leaf, UserRound } from 'lucide-react';

export const NAV = [
  { key: 'today', to: '/today', label: 'Today', icon: Sun, fixed: true },
  { key: 'profile', to: '/profile', label: 'Profile', icon: UserRound, fixed: true },
  { key: 'dashboard', to: '/', label: 'Dashboard', icon: LayoutGrid, end: true },
  { key: 'journal', to: '/journal', label: 'Journal', icon: BookOpen },
  { key: 'india', to: '/india', label: 'India F&O', icon: IndianRupee, hint: 'NSE/BSE options, futures and equity in ₹' },
  { key: 'todos', to: '/todos', label: 'To-do', icon: ListChecks, perm: 'lifestyle' },
  { key: 'discipline', to: '/discipline', label: 'Discipline', icon: ShieldCheck, perm: 'lifestyle', hint: 'Monk mode, learning, revenge check' },
  { key: 'body', to: '/body', label: 'Body', icon: Scale, perm: 'lifestyle', hint: 'Weight, food and Apple Health' },
  { key: 'news', to: '/news', label: 'News', icon: Newspaper },
  { key: 'strategy', to: '/strategy', label: 'Strategy', icon: Target },
  { key: 'analytics', to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { key: 'propfirm', to: '/propfirm', label: 'Propfirm', icon: Building2 },
  { key: 'leaderboard', to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { key: 'options', to: '/options', label: 'Options', icon: Activity, perm: 'options' },
  { key: 'stocks', to: '/stocks', label: 'Stocks', icon: LineChart, perm: 'stocks' },
  { key: 'goldbach', to: '/goldbach', label: 'Goldbach', icon: Gem, perm: 'goldbach' },
  { key: 'levels', to: '/levels', label: 'Daily levels', icon: Sigma, perm: 'levels' },
  { key: 'notes', to: '/notes', label: 'Notes', icon: NotebookPen, perm: 'notes' },
  { key: 'quiz', to: '/quiz', label: 'Quiz', icon: GraduationCap, perm: 'quiz' },
  { key: 'calm', to: '/calm', label: 'Calm', icon: Leaf, perm: 'calm', menuOnly: true },
  { key: 'payouts', to: '/payouts', label: 'Payouts', icon: HandCoins, perm: 'payouts' },
  { key: 'money', to: '/money', label: 'Money', icon: Wallet, perm: 'money' },
  { key: 'lifestyle', to: '/lifestyle', label: 'Lifestyle', icon: HeartPulse, perm: 'lifestyle' },
  { key: 'traders', to: '/traders', label: 'Traders', icon: Users, perm: 'traders' },
  { key: 'access', to: '/access', label: 'Access', icon: KeyRound, perm: 'super' },
];
export const pageByPath = (path) => NAV.find((n) => (n.end ? path === n.to : path === n.to || path.startsWith(`${n.to}/`)));
