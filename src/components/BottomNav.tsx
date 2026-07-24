import { Home, Users, FolderKanban, CalendarDays } from 'lucide-react';

interface BottomNavProps {
  currentRoute: string;
  navigate: (route: string) => void;
}

export function BottomNav({ currentRoute, navigate }: BottomNavProps) {
  const navItems = [
    { id: '/dashboard', label: 'Início', icon: Home },
    { id: '/associados', label: 'Membros', icon: Users },
    { id: '/projetos', label: 'Projetos', icon: FolderKanban },
    { id: '/calendario', label: 'Agenda', icon: CalendarDays },
  ];

  return (
    <nav className="md:hidden fixed bottom-6 left-4 right-4 z-40 bg-white/85 backdrop-blur-md border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.08)] rounded-3xl px-6 py-3 flex justify-between items-center">
      {navItems.map((item) => {
        const isActive = currentRoute === item.id;
        const Icon = item.icon;

        return (
          <button
            key={item.id}
            onClick={() => navigate(item.id)}
            className={`flex flex-1 flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
              isActive ? 'text-[#E31C59]' : 'text-gray-400 hover:text-gray-600'
            }`}
          >
            <Icon size={22} strokeWidth={isActive ? 2.5 : 2} />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
