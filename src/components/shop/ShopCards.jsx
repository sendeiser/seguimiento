import { useState, useEffect } from "react";
import { 
  Sparkles, Star, Zap, Snowflake, Trees, Eye, Shield, Flame, 
  CloudRain, Rainbow, Hexagon, Crown, Heart, Anchor, Sun, 
  Moon, Skull, Cpu, Gem, Coins, CheckCircle2, Check, Lock,
  Pencil, X, Loader2
} from "lucide-react";
import { getSkinByName, SkinPattern, RewardIcon, DragonIcon } from "../../lib/skinThemes";

export function ShopCard({ 
  reward, 
  purchase, 
  isBought: explicitIsBought, 
  isEquipped: explicitIsEquipped, 
  notyxCoins, 
  canAfford: explicitCanAfford, 
  onBuy, 
  onPurchase, 
  onEquip, 
  onPreview, 
  onEditPrice,
  isTeacher = false,
  isDark = false,
  isLoading = false 
}) {
  const [isHovered, setIsHovered] = useState(false);
  const [isEditingPrice, setIsEditingPrice] = useState(false);
  const [priceDraft, setPriceDraft] = useState(reward.cost_coins);
  const [isSavingPrice, setIsSavingPrice] = useState(false);

  useEffect(() => {
    setPriceDraft(reward.cost_coins);
  }, [reward.cost_coins]);

  // Normalise purchase and equipped states
  const isBought = explicitIsBought !== undefined ? explicitIsBought : !!purchase;
  const isEquipped = explicitIsEquipped !== undefined ? explicitIsEquipped : purchase?.status === 'equipped';
  const canAfford = explicitCanAfford !== undefined 
    ? explicitCanAfford 
    : (notyxCoins !== undefined ? notyxCoins >= reward.cost_coins : true);

  const handleActionClick = onPurchase || onBuy;

  const skin = getSkinByName(reward.name);
  const colors = skin?.colors || { 
    primary: "hsl(262 83% 60%)", 
    secondary: "hsl(270 70% 55%)", 
    accent: "hsl(280 90% 70%)", 
    frame: "#9333ea", 
    glow: "rgba(147,51,234,0.6)" 
  };
  
  const bgColor = skin 
    ? (isDark ? skin.bg.dark : skin.bg.light) 
    : (isDark ? '#0f172a' : '#ffffff');
  
  const IconComponent = skin?.icon || Sparkles;
  const pattern = skin?.pattern;

  // Determine if card background is visually dark
  const isCardDark = isDark || (bgColor && typeof bgColor === 'string' && (
    bgColor.startsWith('#0') || 
    bgColor.startsWith('#1') || 
    bgColor.startsWith('#2')
  ));

  return (
    <div 
      className="group relative p-5 sm:p-6 rounded-2xl transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-1 flex flex-col h-full min-w-0 overflow-hidden shadow-md"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        background: bgColor,
        border: isEquipped 
          ? `2px solid ${colors.frame}` 
          : isHovered 
            ? `2px solid ${colors.frame}` 
            : isCardDark ? '1px solid rgba(255,255,255,0.1)' : '1px solid #E2DEC9',
        boxShadow: isEquipped 
          ? `0 12px 28px -8px ${colors.glow}`
          : isHovered 
            ? `0 14px 30px -10px ${colors.glow}`
            : isCardDark ? '0 8px 20px rgba(0,0,0,0.3)' : '0 2px 6px rgba(20,23,31,0.04)',
      }}
    >
      {/* Background Animated Particle Theme Pattern */}
      <SkinPattern pattern={pattern} colors={colors} isHovered={isHovered} />

      {/* Top Ambient Highlight Gradient Bar */}
      <div 
        className="absolute top-0 left-0 right-0 h-1 transition-opacity duration-300 rounded-t-2xl" 
        style={{
          background: `linear-gradient(90deg, ${colors.primary}, ${colors.secondary}, ${colors.accent || colors.frame})`,
          opacity: isHovered || isEquipped ? 1 : 0.65
        }} 
      />

      {/* Top Badges & Actions Row */}
      <div className="flex items-center justify-between mb-4 relative z-10">
        {/* Emblem Box */}
        <div 
          className="w-14 h-14 rounded-xl flex items-center justify-center transition-transform duration-300 group-hover:scale-105 relative overflow-hidden" 
          style={{
            background: `linear-gradient(135deg, ${colors.frame}25, ${colors.frame}10)`,
            border: `1.5px solid ${colors.frame}60`,
          }}
        >
          <RewardIcon reward={reward} name={reward.name} icon={reward.icon} className="w-7 h-7" style={{ color: colors.frame }} />
        </div>

        {/* Right side: Equipped indicator + Preview button */}
        <div className="flex items-center gap-2">
          {isEquipped && (
            <div 
              className="px-2.5 py-1 rounded-full flex items-center gap-1 text-white font-bold text-[10px] uppercase tracking-wider"
              style={{
                background: `linear-gradient(135deg, ${colors.frame}, ${colors.secondary})`,
              }}
            >
              <Check className="w-3 h-3 stroke-[3]" />
              <span>Equipado</span>
            </div>
          )}

          {onPreview && (
            <button 
              type="button"
              onClick={() => onPreview(reward)}
              title="Ver vista previa de la tarjeta 3D"
              className="p-2 rounded-xl transition-colors bg-white/90 border border-[#D5D0BC] text-[#475063] hover:text-[#3730A3] hover:border-[#3730A3] cursor-pointer"
            >
              <Eye className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Theme Name & Rarity */}
      <div className="relative z-10 mb-3">
        <div className="flex items-center gap-1.5 mb-1.5">
          <span 
            className="font-bold text-[10px] uppercase tracking-widest flex items-center gap-1 px-2 py-0.5 rounded-md"
            style={{ 
              color: colors.frame,
              background: `${colors.frame}15`,
              border: `1px solid ${colors.frame}30`
            }}
          >
            <Gem className="w-2.5 h-2.5" /> Tema Notyx
          </span>
        </div>

        <h3 
          className="font-['Bricolage_Grotesque'] font-extrabold text-lg tracking-tight leading-snug truncate" 
          style={{ 
            color: isCardDark ? '#f8fafc' : '#14171F',
          }}
          title={reward.name}
        >
          {reward.name}
        </h3>
      </div>

      {/* Description container */}
      <div 
        className="relative flex-1 mb-5 p-3.5 rounded-xl overflow-hidden border transition-colors duration-200" 
        style={{ 
          background: isCardDark ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.78)', 
          borderColor: `${colors.frame}25` 
        }}
      >
        <div 
          className="absolute -bottom-8 -right-6 opacity-[0.06] pointer-events-none"
          style={{ color: colors.frame }}
        >
          <IconComponent className="w-32 h-32" />
        </div>
        <p 
          className="font-medium text-xs leading-relaxed relative z-10 line-clamp-3" 
          style={{ color: isCardDark ? '#cbd5e1' : '#475063' }}
        >
          {skin?.description || reward.description}
        </p>
      </div>
      
      {/* Price & Action Area */}
      <div className="space-y-3 mt-auto relative z-10">
        {isTeacher ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <span className="font-bold text-[10px] uppercase tracking-widest text-[#6E7687]">
                Precio Docente
              </span>
              <div className="flex items-center gap-1.5 bg-[#FFFBEB] px-2.5 py-1 rounded-lg border border-[#FDE68A]">
                <Coins className="w-3.5 h-3.5 text-[#D97706]" />
                <span className="font-mono font-bold tabular-nums text-sm text-[#92400E]">
                  {reward.cost_coins} <span className="text-[10px]">Coins</span>
                </span>
              </div>
            </div>

            {isEditingPrice ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="number"
                      min="0"
                      step="50"
                      value={priceDraft}
                      onChange={(e) => setPriceDraft(e.target.value)}
                      className="w-full h-10 px-3 text-center font-mono font-bold tabular-nums text-sm rounded-xl border-2 border-[#D97706] focus:outline-none bg-white text-[#14171F]"
                      autoFocus
                    />
                  </div>
                  <button
                    type="button"
                    disabled={isSavingPrice}
                    onClick={async () => {
                      if (onEditPrice) {
                        setIsSavingPrice(true);
                        await onEditPrice(reward, Math.max(0, parseInt(priceDraft) || 0));
                        setIsSavingPrice(false);
                        setIsEditingPrice(false);
                      }
                    }}
                    className="h-10 px-3 rounded-xl font-semibold text-xs bg-[#059669] hover:bg-[#047857] text-white flex items-center justify-center gap-1 cursor-pointer"
                  >
                    {isSavingPrice ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                    <span>Guardar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPriceDraft(reward.cost_coins);
                      setIsEditingPrice(false);
                    }}
                    className="h-10 px-2.5 rounded-xl font-bold text-xs bg-[#EFECE4] text-[#475063] hover:bg-[#E2DEC9] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center justify-center gap-1.5 pt-0.5">
                  {[-100, -50, +50, +100].map(delta => (
                    <button
                      key={delta}
                      type="button"
                      onClick={() => setPriceDraft(prev => Math.max(0, (parseInt(prev) || 0) + delta))}
                      className="px-2 py-0.5 text-[10px] font-mono font-bold rounded-md bg-white text-[#475063] hover:bg-[#FFFBEB] hover:text-[#92400E] border border-[#D5D0BC] cursor-pointer"
                    >
                      {delta > 0 ? `+${delta}` : delta}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsEditingPrice(true)}
                className="w-full h-11 rounded-xl font-semibold uppercase tracking-wider text-xs transition-transform active:scale-[0.98] text-white flex items-center justify-center gap-2 cursor-pointer"
                style={{
                  background: `linear-gradient(135deg, ${colors.frame}, ${colors.secondary})`,
                }}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Modificar Precio</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {!isBought && (
              <div className="flex items-center justify-between px-1">
                <span className="font-bold text-[10px] uppercase tracking-widest text-[#6E7687]">
                  Inversión
                </span>
                <div className="flex items-center gap-1.5 bg-[#FFFBEB] px-2.5 py-1 rounded-lg border border-[#FDE68A]">
                  <Coins className="w-3.5 h-3.5 text-[#D97706]" />
                  <span className="font-mono font-bold tabular-nums text-sm text-[#92400E]">
                    {reward.cost_coins} <span className="text-[10px]">Coins</span>
                  </span>
                </div>
              </div>
            )}
            
            {isEquipped ? (
              <div 
                className="w-full h-11 rounded-xl font-bold uppercase tracking-wider text-xs flex items-center justify-center gap-2 border-2"
                style={{ 
                  background: `${colors.frame}15`,
                  color: colors.frame,
                  borderColor: `${colors.frame}40`
                }}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Tema Equipado</span>
              </div>
            ) : isBought ? (
              <button 
                type="button"
                onClick={() => onEquip?.(reward)}
                disabled={isLoading}
                className="w-full h-11 rounded-xl font-bold uppercase tracking-wider text-xs transition-transform active:scale-[0.98] text-white flex items-center justify-center gap-2 cursor-pointer"
                style={{
                  background: `linear-gradient(135deg, ${colors.frame}, ${colors.secondary})`,
                }}
              >
                <Sparkles className="w-4 h-4" />
                <span>Equipar Tema</span>
              </button>
            ) : (
              <button 
                type="button"
                onClick={() => handleActionClick?.(reward)}
                disabled={!canAfford || isLoading}
                className={`w-full h-11 rounded-xl font-bold uppercase tracking-wider text-xs transition-transform flex items-center justify-center gap-2 ${
                  canAfford 
                    ? 'text-white active:scale-[0.98] cursor-pointer' 
                    : 'cursor-not-allowed bg-[#EFECE4] text-[#6E7687] border border-[#D5D0BC]'
                }`}
                style={canAfford ? {
                  background: `linear-gradient(135deg, ${colors.frame}, ${colors.secondary})`,
                } : {}}
              >
                {canAfford ? (
                  <>
                    <Coins className="w-4 h-4" />
                    <span className="font-mono tabular-nums">Desbloquear ({reward.cost_coins})</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 text-[#6E7687]" />
                    <span className="font-mono tabular-nums">Faltan {Math.max(0, reward.cost_coins - (notyxCoins || 0))} Coins</span>
                  </>
                )}
              </button>
            )}
          </>
        )}
      </div>

      {/* Ambient Shine on Hover */}
      {isHovered && (
        <div 
          className="absolute inset-0 rounded-2xl pointer-events-none transition-opacity duration-500" 
          style={{
            background: `linear-gradient(135deg, transparent 35%, rgba(255,255,255,0.16) 50%, transparent 65%)`,
            animation: 'shine 1.8s ease-in-out infinite'
          }} 
        />
      )}

      <style>{`
        @keyframes shine { 
          0%, 100% { opacity: 0.2; transform: translateX(-10%); } 
          50% { opacity: 0.6; transform: translateX(10%); } 
        }
      `}</style>
    </div>
  );
}

export function ShopCardSkeleton({ isDark }) {
  return (
    <div className="p-5 sm:p-6 rounded-2xl animate-pulse border border-[#E2DEC9]" style={{ background: isDark ? '#14171F' : '#FBF9F5' }}>
      <div className="flex items-center justify-between mb-4">
        <div className="w-14 h-14 rounded-xl" style={{ background: isDark ? '#2A2E3D' : '#EFECE4' }} />
        <div className="w-9 h-9 rounded-xl" style={{ background: isDark ? '#2A2E3D' : '#EFECE4' }} />
      </div>
      <div className="h-5 w-3/4 rounded-lg mb-2" style={{ background: isDark ? '#2A2E3D' : '#EFECE4' }} />
      <div className="h-4 w-1/3 rounded-md mb-4" style={{ background: isDark ? '#2A2E3D' : '#EFECE4' }} />
      <div className="h-20 w-full rounded-xl mb-5" style={{ background: isDark ? '#2A2E3D' : '#EFECE4' }} />
      <div className="h-11 w-full rounded-xl" style={{ background: isDark ? '#2A2E3D' : '#EFECE4' }} />
    </div>
  );
}