import { Home, Users, FolderKanban, CalendarDays, LogOut } from 'lucide-react';

interface SidebarProps {
  currentRoute: string;
  navigate: (route: string) => void;
  handleLogout: () => Promise<void> | void;
  isGuest?: boolean;
  onGoToLogin?: () => void;
  hasSession?: boolean;
  userProfile?: {
    foto_url: string | null;
    nome_social: string | null;
    nome_completo: string | null;
  } | null;
}

export function Sidebar({
  currentRoute,
  navigate,
  handleLogout,
  isGuest = false,
  onGoToLogin,
  hasSession = false,
  userProfile = null,
}: SidebarProps) {
  const navItems = [
    { id: '/dashboard', label: 'Início', icon: Home },
    { id: '/associados', label: 'Membros', icon: Users },
    { id: '/projetos', label: 'Projetos', icon: FolderKanban },
    { id: '/calendario', label: 'Agenda', icon: CalendarDays },
  ];

  return (
    <aside className="hidden md:flex flex-col justify-between w-64 min-h-screen h-full bg-white border-r border-gray-200 p-6 sticky top-0 left-0">
      <div className="flex items-center justify-start">
        <img
          src="/logo-rotaract-mackenzie.png"
          alt="MackApp"
          className="h-10 w-auto object-contain"
        />
      </div>

      <nav className="mt-6">
        <div className="flex flex-col gap-2">
          {navItems.map((item) => {
            const isActive = currentRoute === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
                className={`flex items-center gap-3 px-4 py-3 rounded-[12px] font-medium transition-colors w-full ${
                  isActive ? 'bg-cranberry/10 text-cranberry' : 'text-text-muted hover:bg-brand-surface-raised hover:text-text-main'
                }`}
              >
                <Icon size={20} />
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>

      {isGuest && (
        <div className="mt-auto pt-6 border-t border-gray-100">
          <button
            onClick={onGoToLogin}
            className="w-full h-10 rounded-[10px] bg-cranberry text-on-cranberry text-[11px] font-bold uppercase tracking-widest hover:bg-cranberry-dark transition-colors"
          >
            Fazer Login
          </button>
        </div>
      )}

      {!isGuest && (
        <div className="mt-auto pt-6 border-t border-gray-100">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-4 py-3 rounded-[12px] font-medium transition-colors w-full text-text-muted hover:bg-brand-surface-raised hover:text-text-main"
          >
            <LogOut size={20} />
            Sair
          </button>
        </div>
      )}
    </aside>
  );
}
