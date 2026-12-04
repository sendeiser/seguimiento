import { useState, memo, useCallback } from "react";
import { Outlet, Navigate, Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../providers/AuthProvider";
import { supabase } from "../lib/supabase";
import {
  LogOut, GraduationCap, LayoutDashboard, Trophy, ShoppingBag, ChevronLeft
} from "lucide-react";

const NavItem = memo(({ to, icon: Icon, children, collapsed, isActive }) => (
  <Link
    to={to}
    aria-current={isActive ? "page" : undefined}
    className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-semibold tracking-tight transition-[background-color,color,border-color,box-shadow] duration-150 active:scale-[0.98]
      ${isActive
        ? "bg-white text-[#3730A3] font-bold border border-[#E2DEC9] shadow-2xs"
        : "text-[#475063] hover:bg-[#EFECE4] hover:text-[#14171F] border border-transparent"
      }`}
  >
    <Icon className={`w-4 h-4 shrink-0 transition-colors ${isActive ? "text-[#3730A3]" : "text-[#6E7687] group-hover:text-[#14171F]"}`} />
    {!collapsed && <span className="truncate">{children}</span>}
  </Link>
));

const MobileNavItem = memo(({ to, icon: Icon, label, isActive }) => (
  <Link
    to={to}
    aria-current={isActive ? "page" : undefined}
    className={`flex flex-col items-center justify-center gap-1 py-1.5 px-3 rounded-xl transition-[color,background-color] duration-150 active:scale-95 min-w-0
      ${isActive ? "text-[#3730A3] bg-[#EFECE4]/70 font-bold" : "text-[#6E7687] hover:text-[#14171F] font-medium"}`}
  >
    <Icon className="w-5 h-5" />
    <span className="text-[11px] tracking-tight leading-none">{label}</span>
  </Link>
));

export default function DashboardLayout() {
  const { user, profile, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const handleLogout = useCallback(async () => {
    await supabase.auth.signOut();
    navigate("/login");
  }, [navigate]);

  const isActive = useCallback((path) => {
    if (path === "/home") return location.pathname === "/home";
    return location.pathname.startsWith(path);
  }, [location.pathname]);

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;

  const isTeacher = profile?.role === "teacher";

  const teacherNav = [
    {
      label: "Consola",
      items: [
        { to: "/home", icon: LayoutDashboard, text: "Mis Clases" },
        { to: "/shop", icon: ShoppingBag, text: "Bazar / Tienda" }
      ]
    },
  ];

  const studentNav = [
    {
      label: "Navegación",
      items: [
        { to: "/home", icon: LayoutDashboard, text: "Mi Progreso" },
        { to: "/ranking", icon: Trophy, text: "Ranking" },
        { to: "/shop", icon: ShoppingBag, text: "Bazar" },
      ]
    },
  ];

  const mobileNav = isTeacher
    ? [
        { to: "/home", icon: LayoutDashboard, label: "Clases" },
        { to: "/shop", icon: ShoppingBag, label: "Bazar" },
      ]
    : [
        { to: "/home", icon: LayoutDashboard, label: "Progreso" },
        { to: "/ranking", icon: Trophy, label: "Ranking" },
        { to: "/shop", icon: ShoppingBag, label: "Bazar" },
      ];

  const groups = isTeacher ? teacherNav : studentNav;

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#14171F]">
      {/* Skip link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:bg-[#3730A3] focus:text-white focus:rounded-xl focus:text-sm focus:font-bold"
      >
        Saltar al contenido principal
      </a>

      {/* Desktop Sidebar */}
      <aside
        aria-label="Navegación principal"
        className={`fixed inset-y-0 left-0 z-40 bg-[#FBF9F5] border-r border-[#E2DEC9]
        flex-col hidden md:flex transition-[width] duration-200 ease-out
        ${sidebarCollapsed ? "w-16" : "w-56"}`}
      >
        {/* Brand Header */}
        <Link
          to="/home"
          className={`flex items-center gap-2.5 border-b border-[#E2DEC9] px-4 h-16 shrink-0 hover:bg-[#EFECE4]/50 transition-colors
          ${sidebarCollapsed ? "justify-center px-0" : ""}`}
        >
          <div className="bg-[#3730A3] p-2 rounded-xl border border-[#2E278F] shadow-2xs shrink-0">
            <GraduationCap className="w-4 h-4 text-white" />
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0">
              <p className="font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] text-base leading-none tracking-tight">
                Notyx Edu
              </p>
              <p className="text-[10px] font-mono font-semibold text-[#6E7687] mt-1 tracking-wider uppercase">
                {isTeacher ? "Consola Docente" : "Portal Alumno"}
              </p>
            </div>
          )}
        </Link>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {groups.map((group) => (
            <div key={group.label}>
              {!sidebarCollapsed && (
                <p className="px-3 mb-2 text-[10px] font-mono font-bold text-[#6E7687] tracking-widest uppercase">
                  {group.label}
                </p>
              )}
              <div className="space-y-1">
                {group.items.map((item) => (
                  <NavItem key={item.to} to={item.to} icon={item.icon} collapsed={sidebarCollapsed} isActive={isActive(item.to)}>
                    {item.text}
                  </NavItem>
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Collapse toggle */}
        <button
          type="button"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          className="mx-3 mb-2 p-2 rounded-xl text-[#6E7687] hover:bg-[#EFECE4] hover:text-[#14171F] transition-colors hidden lg:flex items-center justify-center cursor-pointer active:scale-95"
          title={sidebarCollapsed ? "Expandir menú" : "Colapsar menú"}
        >
          <ChevronLeft className={`w-4 h-4 transition-transform duration-200 ${sidebarCollapsed ? "rotate-180" : ""}`} />
        </button>

        {/* User Card */}
        <div className="border-t border-[#E2DEC9] p-3 bg-[#EFECE4]/55">
          <div className={`flex items-center gap-2.5 ${sidebarCollapsed ? "justify-center" : ""}`}>
            <div className="w-8 h-8 rounded-lg bg-[#2B3A67] border border-[#1E2A4A] flex items-center justify-center text-white font-['Bricolage_Grotesque'] font-bold text-xs shrink-0">
              {(profile?.full_name || "?")[0].toUpperCase()}
            </div>
            {!sidebarCollapsed && (
              <>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#14171F] truncate leading-tight">
                    {profile?.full_name || "Usuario"}
                  </p>
                  <span className="text-[10px] font-mono font-semibold text-[#6E7687] uppercase tracking-wider">
                    {isTeacher ? "Docente" : "Alumno"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="p-1.5 rounded-lg text-[#6E7687] hover:text-[#DC2626] hover:bg-rose-50 transition-colors cursor-pointer active:scale-95"
                  aria-label="Cerrar sesión"
                  title="Cerrar sesión"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navegación móvil"
        className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-[#FBF9F5]/95 backdrop-blur-md border-t border-[#E2DEC9] flex items-center justify-around h-16 px-2 safe-area-bottom"
      >
        {mobileNav.map((item) => (
          <MobileNavItem key={item.to} to={item.to} icon={item.icon} label={item.label} isActive={isActive(item.to)} />
        ))}
      </nav>

      {/* Top Bar (Mobile) */}
      <header className="md:hidden sticky top-0 z-30 bg-[#FBF9F5]/95 backdrop-blur-md border-b border-[#E2DEC9] px-4 h-14 flex items-center justify-between">
        <Link to="/home" className="flex items-center gap-2.5">
          <div className="bg-[#3730A3] p-1.5 rounded-lg border border-[#2E278F] shrink-0">
            <GraduationCap className="w-4 h-4 text-white" />
          </div>
          <span className="font-['Bricolage_Grotesque'] font-extrabold text-[#14171F] tracking-tight text-sm">
            Notyx Edu
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#2B3A67] flex items-center justify-center text-white font-bold text-xs">
            {(profile?.full_name || "?")[0].toUpperCase()}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="p-1.5 rounded-lg text-[#6E7687] hover:text-[#DC2626] hover:bg-rose-50 transition-colors cursor-pointer"
            aria-label="Cerrar sesión"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" tabIndex="-1" className={`md:pl-56 transition-[padding] duration-200 pb-20 md:pb-8 ${sidebarCollapsed ? "md:pl-16" : ""}`}>
        <div className="max-w-7xl mx-auto p-4 sm:p-6 md:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
