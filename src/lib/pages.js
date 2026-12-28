// Every page in the app menu, with who can open it. My pages (toggles) and the menus read this list.
import { FlaskConical, ChartNoAxesCombined, CandlestickChart, PanelsTopLeft, Sun, LayoutGrid, BookOpen, IndianRupee, Newspaper, Target, BarChart3, Building2, Trophy, Activity, LineChart, Gem, Sigma, NotebookPen, GraduationCap, HandCoins, Wallet, HeartPulse, Users, KeyRound, ListChecks, ShieldCheck, Scale, Leaf, UserRound } from 'lucide-react';

// Secondary features remain opt-in from My pages. Existing choices take precedence.
export const DEFAULT_HIDDEN = ['body','calm','todos','leaderboard','quiz','lifestyle','notes'];
export const MARKET_TOOLS = ['options','stocks','goldbach','levels','news'];
export const NAV = [
  { key:'derivatives',to:'/derivatives',label:'Options & futures',icon:CandlestickChart,hint:'India and US trades, plans, calls and puts' },
  { key:'progress',to:'/progress',label:'Goals & scenarios',icon:ChartNoAxesCombined,hint:'Win rate, drawdown and possible outcomes' },
  { key:'markets',to:'/markets',label:'Market Tools',icon:PanelsTopLeft,fixed:true,hint:'India, US and gold' },
  { key: 'today', to: '/today', label: 'Today', icon: Sun, fixed: true },
  { key: 'profile', to: '/profile', label: 'Profile', icon: UserRound, fixed: true },
  { key: 'dashboard', to: '/', label: 'Dashboard', icon: LayoutGrid, end: true },
  { key: 'journal', to: '/journal', label: 'Trade journal', icon: BookOpen },
  { key: 'india', to: '/india', label: 'India detail', icon: IndianRupee, hint: 'NSE/BSE options, futures and equity in ₹' },
  { key: 'todos', to: '/todos', label: 'To-do', icon: ListChecks, perm: 'lifestyle' },
  { key: 'discipline', to: '/discipline', label: 'Discipline', icon: ShieldCheck, perm: 'lifestyle', hint: 'Monk mode, learning, revenge check' },
  { key: 'body', to: '/body', label: 'Body', icon: Scale, perm: 'lifestyle', hint: 'Weight, food and Apple Health' },
  { key: 'news', to: '/news', label: 'News', icon: Newspaper },
  { key: 'strategy', to: '/strategy', label: 'Strategy', icon: Target },
  { key: 'quant', to: '/quant', label: 'Quant Lab', icon: FlaskConical, hint: 'Risk, confluence, execution and performance studies' },
  { key: 'analytics', to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { key: 'propfirm', to: '/propfirm', label: 'Propfirm', icon: Building2 },
  { key: 'leaderboard', to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { key: 'options', to: '/options', label: 'Option Chain', icon: Activity, perm: 'options' },
  { key: 'stocks', to: '/stocks', label: 'Stocks', icon: LineChart, perm: 'stocks' },
  { key: 'goldbach', to: '/goldbach', label: 'Goldbach', icon: Gem, perm: 'goldbach' },
  { key: 'levels', to: '/levels', label: 'Gold Levels', icon: Sigma, perm: 'levels' },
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
