import { FP_CLIP_CATALOG, FpClipId } from '../combat/fpHandClips';
import { HudSnapshot, Language, STRINGS } from '../core/types';
import { Volume2, VolumeX, Pause, Hand, Bone, Play, SkipForward } from 'lucide-react';

interface HudProps {
  hud: HudSnapshot;
  language: Language;
  colorBlindSafe: boolean;
  onPause: () => void;
  onToggleMute: () => void;
  onLockAim: () => void;
  onHandFlex: () => void;
  onCycleHandTier: () => void;
  onToggleFpRigDebug: () => void;
  onSelectFpClip: (clipId: FpClipId) => void;
  onSelectFpTimeScale: (scale: number) => void;
  onToggleFpPaused: (paused: boolean) => void;
  onStepFpFrame: () => void;
  onToggleFpSkeleton: (show: boolean) => void;
  onToggleFpIkBlend: (blend: number) => void;
}

export function HudOverlay({
  hud,
  language,
  colorBlindSafe,
  onPause,
  onToggleMute,
  onLockAim,
  onHandFlex,
  onCycleHandTier,
  onToggleFpRigDebug,
  onSelectFpClip,
  onSelectFpTimeScale,
  onToggleFpPaused,
  onStepFpFrame,
  onToggleFpSkeleton,
  onToggleFpIkBlend,
}: HudProps) {
  if (hud.screen !== 'playing') return null;
  const t = STRINGS[language];
  const isTouch = hud.isTouchDevice;
  const hpColor = colorBlindSafe ? '#84cc16' : '#22c55e';
  const hpPct = Math.max(0, Math.min(100, (hud.health / Math.max(1, hud.maxHealth)) * 100));
  const armPct = Math.max(0, Math.min(100, (hud.armour / Math.max(1, hud.maxArmour)) * 100));
  const furyDash = 113.1; // 2 * PI * 18
  const furyOffset = hud.furyActive
    ? furyDash * (1 - hud.furyTimeLeft / 8)
    : furyDash * (1 - hud.furyCharge);

  const isOnline = hud.mode === 'online' && !!hud.onlineRoom;
  const onlineTime = hud.onlineRoom ? Math.max(0, Math.ceil(hud.onlineRoom.matchTimeLeft)) : 0;
  const dispSecs = isOnline ? onlineTime : Math.floor(hud.waveTimer);
  const mins = Math.floor(dispSecs / 60);
  const secs = Math.floor(dispSecs % 60);
  const timeStr = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  const showLongbowScope = hud.activeWeapon === 'longbow' && hud.adsBlend > 0.76 && !hud.respawning;
  const showSkylanceOptic = hud.activeWeapon === 'skylance' && hud.adsBlend > 0.76 && !hud.respawning;
  const localPlayer = isOnline ? hud.onlineRoom?.players.find((p) => p.id === hud.localPlayerId) : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 safe-pad overflow-hidden">
      {/* Damage / low health screen vignette */}
      {(hud.damageFlash > 0.02 || hud.lowHealth) && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 ${hud.lowHealth ? 120 : 80}px rgba(229, 45, 60, ${Math.min(0.65, hud.damageFlash * 0.55 + (hud.lowHealth ? 0.25 : 0))})`,
          }}
        />
      )}

      {/* FURY subtle edge tint */}
      {hud.furyActive && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 90px rgba(34, 211, 238, 0.28)',
          }}
        />
      )}

      {/* Longbow DMR ADS Optical Scope Overlay */}
      {showLongbowScope && (
        <div className="fixed inset-0 pointer-events-none z-10 flex items-center justify-center">
          <svg className="w-full h-full" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice">
            <defs>
              <mask id="gd-scope-mask">
                <rect width="1200" height="700" fill="white" />
                <circle cx="600" cy="350" r="245" fill="black" />
              </mask>
            </defs>
            <rect width="1200" height="700" fill="#05080c" fillOpacity="0.96" mask="url(#gd-scope-mask)" />
            <circle cx="600" cy="350" r="245" fill="rgba(34,211,238,0.03)" stroke="#1e293b" strokeWidth="14" />
            <circle cx="600" cy="350" r="236" fill="none" stroke="rgba(238,244,248,0.22)" strokeWidth="1.5" />
            {/* Crosshair lines */}
            <line x1="358" y1="350" x2="520" y2="350" stroke="rgba(238,244,248,0.88)" strokeWidth="2.5" />
            <line x1="680" y1="350" x2="842" y2="350" stroke="rgba(238,244,248,0.88)" strokeWidth="2.5" />
            <line x1="520" y1="350" x2="680" y2="350" stroke="rgba(238,244,248,0.82)" strokeWidth="1" />
            <line x1="600" y1="112" x2="600" y2="290" stroke="rgba(238,244,248,0.88)" strokeWidth="2.5" />
            <line x1="600" y1="410" x2="600" y2="588" stroke="rgba(238,244,248,0.88)" strokeWidth="2.5" />
            <line x1="600" y1="290" x2="600" y2="410" stroke="rgba(238,244,248,0.82)" strokeWidth="1" />
            {/* MIL-DOT & range stadia ticks */}
            {[-90, -60, -30, 30, 60, 90].map((d) => (
              <g key={`x${d}`}>
                <line x1={600 + d} y1="344" x2={600 + d} y2="356" stroke="#22d3ee" strokeWidth="1.2" />
                <line x1="594" y1={350 + d} x2="606" y2={350 + d} stroke="#22d3ee" strokeWidth="1.2" />
              </g>
            ))}
            <circle cx="600" cy="350" r="2.6" fill="#e52d3c" />
            <text x="616" y="418" fill="#22d3ee" fontSize="11" fontFamily="monospace">200M</text>
            <text x="616" y="448" fill="#93a3b5" fontSize="10" fontFamily="monospace">400M</text>
          </svg>
        </div>
      )}

      {/* Skylance Targeting Optic Overlay */}
      {showSkylanceOptic && (
        <div className="fixed inset-0 pointer-events-none z-10 flex items-center justify-center">
          <div className="fixed inset-0 border-[28px] sm:border-[52px] border-[#05080c]/92" />
          <div className="relative w-[min(420px,68vw)] h-[min(260px,54vh)] border border-[#22d3ee]/40">
            <div className="absolute -top-1 -left-1 w-6 h-6 border-t-2 border-l-2 border-[#22d3ee]" />
            <div className="absolute -top-1 -right-1 w-6 h-6 border-t-2 border-r-2 border-[#22d3ee]" />
            <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-2 border-l-2 border-[#22d3ee]" />
            <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-2 border-r-2 border-[#22d3ee]" />
            <div className="absolute left-3 top-1/2 -translate-y-1/2 flex flex-col gap-3 text-[9px] font-mono-tab text-[#22d3ee]/80">
              <span>+20</span>
              <span>+10</span>
              <span>00</span>
              <span>-10</span>
            </div>
            <div
              className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[11px] font-mono-tab font-bold tracking-widest"
              style={{ color: hud.lockState === 'locked' ? '#e52d3c' : '#22d3ee' }}
            >
              {hud.lockState === 'locked' ? 'MISSILE LOCKED' : hud.lockState === 'locking' ? 'ACQUIRING...' : 'AA OPTIC READY'}
            </div>
          </div>
        </div>
      )}

      {/* Respawning Overlay (Online 4v4) */}
      {hud.respawning && (
        <div className="fixed inset-0 z-25 bg-[#0b0f14]/65 flex flex-col items-center justify-center pointer-events-none">
          <div className="font-display font-extrabold text-4xl tracking-widest text-[#e52d3c]">
            {t.respawning}
          </div>
        </div>
      )}

      {/* Top Left on touch: HP & Armour; Desktop gets Pause/Mute utility here */}
      <div className="absolute top-2.5 left-3 flex flex-col gap-1.5">
        {isTouch && (
          <div className="gd-panel-sm px-2.5 py-1.5 min-w-[148px]">
            <div className="flex items-center justify-between text-[11px] font-mono-tab">
              <span className="text-[#93a3b5]">{t.armour}</span>
              <span className="text-[#22d3ee] font-bold">{hud.armour}</span>
            </div>
            <div className="h-1.5 bg-white/15 mt-0.5 overflow-hidden">
              <div className="h-full bg-[#22d3ee]" style={{ width: `${armPct}%` }} />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono-tab mt-1">
              <span className="text-[#93a3b5]">{t.health}</span>
              <span className="font-bold" style={{ color: hud.lowHealth ? '#e52d3c' : hpColor }}>
                {hud.health}
              </span>
            </div>
            <div className="h-1.5 bg-white/15 mt-0.5 overflow-hidden">
              <div
                className="h-full"
                style={{ width: `${hpPct}%`, backgroundColor: hud.lowHealth ? '#e52d3c' : hpColor }}
              />
            </div>
          </div>
        )}

        {/* Debug metrics (?debug=1) */}
        {hud.debugMode && (
          <div className="gd-panel-sm px-2 py-1 text-[10px] font-mono-tab text-[#22d3ee] mt-11">
            {hud.fps} FPS · {hud.drawCalls} DC · {Math.round(hud.triangles / 1000)}k TRI · {hud.lightingState.toUpperCase()}
          </div>
        )}
      </div>

      {/* Dedicated z-[45] Pause & Mute utility buttons — sits ABOVE TouchControls z-30 look layer so taps always fire! */}
      <div
        className={`fixed ${isTouch ? 'top-[82px]' : 'top-2.5'} left-3 z-[45] flex items-center gap-2 pointer-events-auto`}
      >
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.stopPropagation();
            onPause();
          }}
          aria-label="Pause"
          className={`gd-panel-sm ${isTouch ? 'w-11 h-11' : 'w-9 h-9'} flex items-center justify-center text-[#eef4f8] active:scale-90 active:bg-[#e52d3c] hover:border-[#22d3ee] cursor-pointer touch-manipulation`}
        >
          <Pause size={isTouch ? 20 : 16} />
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.stopPropagation();
            onToggleMute();
          }}
          aria-label="Mute"
          className={`gd-panel-sm ${isTouch ? 'w-11 h-11' : 'w-9 h-9'} flex items-center justify-center text-[#eef4f8] active:scale-90 hover:border-[#22d3ee] cursor-pointer touch-manipulation`}
        >
          {hud.muted ? (
            <VolumeX size={isTouch ? 20 : 16} className="text-[#e52d3c]" />
          ) : (
            <Volume2 size={isTouch ? 20 : 16} />
          )}
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.stopPropagation();
            onHandFlex();
          }}
          aria-label="Flex Hand Joints"
          title={language === 'ar' ? 'حركة مفاصل اليد (V)' : 'Flex Hand Joints (V)'}
          className={`gd-panel-sm ${isTouch ? 'w-11 h-11' : 'w-9 h-9'} flex items-center justify-center text-[#22d3ee] active:scale-90 hover:border-[#22d3ee] cursor-pointer touch-manipulation`}
        >
          <Hand size={isTouch ? 19 : 15} />
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.stopPropagation();
            onCycleHandTier();
          }}
          aria-label="Evolve Hand Tier"
          title={language === 'ar' ? 'تطوير اليد (U)' : 'Evolve Hand Tier (U)'}
          className={`gd-panel-sm ${isTouch ? 'h-11 px-2.5 text-xs' : 'h-9 px-2 text-[11px]'} flex items-center justify-center font-mono-tab font-extrabold tracking-wider text-[#f59e0b] active:scale-90 hover:border-[#f59e0b] cursor-pointer touch-manipulation`}
        >
          H{hud.handTier || 1}
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFpRigDebug();
          }}
          aria-label="Toggle Rigged Hands & Skeleton Debug"
          title="Stage 1: Rigged GLB Hands & Skeleton Debug (F9)"
          className={`gd-panel-sm ${isTouch ? 'h-11 px-2.5 text-xs' : 'h-9 px-2.5 text-[11px]'} flex items-center gap-1.5 font-mono-tab font-bold tracking-wider active:scale-90 cursor-pointer touch-manipulation ${
            hud.fpRigDebug.enabled
              ? 'border-[#22d3ee] bg-[#22d3ee]/20 text-[#22d3ee]'
              : 'text-[#eef4f8] hover:border-[#22d3ee]'
          }`}
        >
          <Bone size={isTouch ? 17 : 14} />
          <span>SKEL</span>
        </button>
      </div>

      {/* Stage 1: Rigged GLB Hands + Skeleton + Slow-Motion Debug Panel */}
      {hud.fpRigDebug.enabled && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="pointer-events-auto fixed top-14 left-3 z-[45] w-[min(340px,92vw)] max-h-[72vh] overflow-y-auto gd-panel p-3 text-xs font-mono-tab text-[#eef4f8] space-y-2.5"
        >
          <div className="flex items-center justify-between border-b border-white/15 pb-1.5">
            <span className="font-display font-bold tracking-wider text-[#22d3ee]">
              STAGE 1 · GLB RIG & SKELETON
            </span>
            <span className="text-[10px] text-[#93a3b5]">[F9] CLOSE</span>
          </div>

          {!hud.fpRigDebug.ready ? (
            <div className="text-[11px] text-[#f59e0b]">
              {hud.fpRigDebug.loadingError
                ? `Rig Error: ${hud.fpRigDebug.loadingError}`
                : 'Loading rigged GLB arms...'}
            </div>
          ) : (
            <>
              {hud.fpRigDebug.report && (
                <div className="bg-black/40 border border-white/10 p-2 space-y-1 text-[10px]">
                  <div className="flex justify-between">
                    <span className="text-[#93a3b5]">Asset</span>
                    <span className="text-[#eef4f8] truncate max-w-[210px]">
                      {hud.fpRigDebug.report.isDedicatedFpAsset
                        ? 'fps_arms.glb (Dedicated FP)'
                        : 'soldier_base.glb (Arm-Masked)'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#93a3b5]">Geometry</span>
                    <span>
                      {hud.fpRigDebug.report.boneCount} bones · {hud.fpRigDebug.report.triangleCount} tris
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#93a3b5]">5 Fingers / IK</span>
                    <span className="text-[#22c55e]">
                      {hud.fpRigDebug.report.hasAllFiveFingers ? 'YES' : 'PARTIAL'} ·{' '}
                      {hud.fpRigDebug.report.ikActive ? 'CCDIKSolver OK' : 'NO IK'}
                    </span>
                  </div>
                  {hud.fpRigDebug.report.missingFeatures.length > 0 && (
                    <div className="text-[10px] text-[#f59e0b] pt-1 border-t border-white/10">
                      Missing dedicated asset parts: {hud.fpRigDebug.report.missingFeatures.join('; ')}
                    </div>
                  )}
                </div>
              )}

              {/* Live Anatomical Joint Limits Readout */}
              <div className="grid grid-cols-2 gap-1.5 bg-black/35 border border-white/10 p-2 text-[10px]">
                <div>
                  <div className="text-[#93a3b5]">L INDEX (0-90/100/80)</div>
                  <div className="text-[#22d3ee]">
                    {hud.fpRigDebug.leftIndexAngles.mcp}° / {hud.fpRigDebug.leftIndexAngles.pip}° /{' '}
                    {hud.fpRigDebug.leftIndexAngles.dip}°
                  </div>
                </div>
                <div>
                  <div className="text-[#93a3b5]">L THUMB (0-50 / 0-80)</div>
                  <div className="text-[#22d3ee]">
                    {hud.fpRigDebug.leftThumbAngles.mcp}° / {hud.fpRigDebug.leftThumbAngles.pip}°
                  </div>
                </div>
              </div>

              {/* Skeleton / IK Helper & Playback Controls */}
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => onToggleFpSkeleton(!hud.fpRigDebug.showSkeleton)}
                  className={`px-2 py-1 border text-[10px] cursor-pointer ${
                    hud.fpRigDebug.showSkeleton
                      ? 'border-[#22d3ee] bg-[#22d3ee]/20 text-[#22d3ee]'
                      : 'border-white/20 text-[#93a3b5]'
                  }`}
                >
                  Bones: {hud.fpRigDebug.showSkeleton ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFpIkBlend(hud.fpRigDebug.ikBlend > 0.1 ? 0 : 0.65)}
                  className={`px-2 py-1 border text-[10px] cursor-pointer ${
                    hud.fpRigDebug.ikBlend > 0.1
                      ? 'border-[#f59e0b] bg-[#f59e0b]/20 text-[#f59e0b]'
                      : 'border-white/20 text-[#93a3b5]'
                  }`}
                >
                  CCDIK: {Math.round(hud.fpRigDebug.ikBlend * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFpPaused(!hud.fpRigDebug.paused)}
                  className="px-2 py-1 border border-white/20 hover:border-[#22d3ee] text-[10px] flex items-center gap-1 cursor-pointer"
                >
                  {hud.fpRigDebug.paused ? <Play size={11} /> : <Pause size={11} />}
                  {hud.fpRigDebug.paused ? 'PLAY' : 'PAUSE'}
                </button>
                <button
                  type="button"
                  onClick={onStepFpFrame}
                  className="px-2 py-1 border border-white/20 hover:border-[#22d3ee] text-[10px] flex items-center gap-1 cursor-pointer"
                >
                  <SkipForward size={11} />
                  STEP
                </button>
              </div>

              {/* Slow-Motion Speed Selector */}
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-[#93a3b5]">
                  <span>SLOW-MOTION SPEED</span>
                  <span>
                    {hud.fpRigDebug.clipTime.toFixed(2)}s / {hud.fpRigDebug.clipDuration.toFixed(2)}s
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {[0.1, 0.25, 0.5, 1.0].map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => onSelectFpTimeScale(spd)}
                      className={`py-1 border text-[10px] cursor-pointer ${
                        Math.abs(hud.fpRigDebug.timeScale - spd) < 0.02
                          ? 'border-[#22d3ee] bg-[#22d3ee]/20 text-[#22d3ee] font-bold'
                          : 'border-white/15 text-[#93a3b5] hover:border-white/40'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>

              {/* Isolated Keyframed Animation Clips */}
              <div className="space-y-1">
                <div className="text-[10px] text-[#93a3b5]">ISOLATED ANIMATION CLIPS</div>
                <div className="grid grid-cols-2 gap-1">
                  {FP_CLIP_CATALOG.map((clip) => (
                    <button
                      key={clip.id}
                      type="button"
                      onClick={() => onSelectFpClip(clip.id)}
                      className={`px-2 py-1 border text-left text-[10px] truncate cursor-pointer ${
                        hud.fpRigDebug.clipId === clip.id
                          ? 'border-[#22d3ee] bg-[#22d3ee]/20 text-[#22d3ee] font-bold'
                          : 'border-white/15 text-[#eef4f8]/80 hover:border-white/40'
                      }`}
                    >
                      {clip.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Top Center: Wave / Enemies / Timer (Solo) OR Team Scoreboard (Online 4v4) */}
      <div className="absolute top-2.5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5">
        {isOnline && hud.onlineRoom ? (
          <div className="gd-panel-sm px-3.5 py-1.5 flex items-center gap-3 text-xs font-display tracking-wider">
            <span className="font-mono-tab font-extrabold text-base text-[#22d3ee]">
              {hud.onlineRoom.scores.blue}
            </span>
            <span className="text-[10px] text-[#22d3ee] font-bold">BLUE</span>
            <span className="text-white/25">|</span>
            <span className="font-mono-tab text-sm font-bold text-[#eef4f8]">{timeStr}</span>
            <span className="text-[10px] text-[#93a3b5] font-mono-tab">/{hud.onlineRoom.scoreLimit}</span>
            <span className="text-white/25">|</span>
            <span className="text-[10px] text-[#e52d3c] font-bold">RED</span>
            <span className="font-mono-tab font-extrabold text-base text-[#e52d3c]">
              {hud.onlineRoom.scores.red}
            </span>
          </div>
        ) : (
          <div className="gd-panel-sm px-3.5 py-1 flex items-center gap-3 text-xs font-display tracking-wider">
            <span className="text-[#eef4f8] font-bold">
              {t.wave} <span className="text-[#22d3ee] font-mono-tab">{hud.wave}{hud.mode === 'assault' ? '/10' : ''}</span>
            </span>
            <span className="text-white/25">|</span>
            <span className="text-[#93a3b5]">
              {hud.enemiesRemaining} <span className="text-[#e52d3c] font-bold">{t.left}</span>
            </span>
            <span className="text-white/25">|</span>
            <span className="font-mono-tab text-[#eef4f8]">{timeStr}</span>
          </div>
        )}

        {hud.bossActive && !isOnline && (
          <div className="gd-panel px-3 py-1.5 w-[min(360px,62vw)]">
            <div className="flex items-center justify-between text-[11px] font-display font-bold tracking-widest">
              <span className="text-[#e52d3c]">{hud.bossName}</span>
              <span className="text-[#eef4f8] font-mono-tab">PHASE {hud.bossPhase}/3</span>
            </div>
            <div className="h-2 bg-white/15 mt-1 overflow-hidden">
              <div
                className="h-full bg-[#e52d3c]"
                style={{ width: `${Math.max(0, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {hud.grenadeWarning && (
          <div className="px-2.5 py-0.5 bg-[#e52d3c] text-white text-[11px] font-display font-bold tracking-widest">
            INCOMING BLAST
          </div>
        )}
      </div>

      {/* Top Right: HEAT Rank + Score (Solo) OR K/D + Kill Feed (Online 4v4) */}
      <div className="absolute top-2.5 right-3 flex flex-col items-end gap-1">
        {isOnline && hud.onlineRoom ? (
          <>
            <div className="gd-panel-sm px-3 py-1.5 min-w-[138px]">
              <div className="flex items-center justify-between text-[10px] font-display font-bold tracking-wider">
                <span style={{ color: hud.localTeam === 'blue' ? '#22d3ee' : '#e52d3c' }}>
                  {hud.localTeam.toUpperCase()}
                </span>
                <span className="text-[#93a3b5] font-mono-tab">{hud.onlineRoom.code}</span>
              </div>
              <div className="flex items-center justify-between text-xs font-mono-tab mt-0.5">
                <span className="text-[#93a3b5]">K/D</span>
                <span className="text-[#eef4f8] font-bold">
                  {localPlayer?.kills ?? 0} / {localPlayer?.deaths ?? 0}
                </span>
              </div>
            </div>
            <div className="flex flex-col items-end gap-0.5">
              {hud.killFeed.slice(0, 4).map((ev) => (
                <div key={ev.id} className="gd-panel-sm px-2 py-0.5 text-[10px] font-mono-tab flex items-center gap-1.5">
                  <span style={{ color: ev.killerTeam === 'blue' ? '#22d3ee' : '#ff6b77' }} className="font-bold">
                    {ev.killerName}
                  </span>
                  <span className="text-white/50">{ev.isCrit ? '✦' : '›'}</span>
                  <span style={{ color: ev.victimTeam === 'blue' ? '#22d3ee' : '#ff6b77' }}>
                    {ev.victimName}
                  </span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="gd-panel-sm px-3 py-1.5 min-w-[144px]">
              <div className="flex items-center justify-between gap-2">
                <span
                  className="font-display font-extrabold text-sm tracking-wider"
                  style={{ color: hud.heatTier.color }}
                >
                  {hud.heatTier.label}
                </span>
                <span className="font-mono-tab text-xs font-bold text-[#eef4f8]">
                  x{hud.heatTier.multiplier.toFixed(1)}
                </span>
              </div>
              <div className="h-1 bg-white/15 mt-1 overflow-hidden">
                <div
                  className="h-full"
                  style={{ width: `${hud.heatProgress * 100}%`, backgroundColor: hud.heatTier.color }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono-tab mt-1">
                <span className="text-[#93a3b5]">{t.score}</span>
                <span className="text-[#eef4f8] font-bold">{hud.score.toLocaleString()}</span>
              </div>
            </div>

            {/* Bonus feed */}
            <div className="hidden sm:flex flex-col items-end gap-0.5">
              {hud.bonusFeed.slice(0, 3).map((b) => (
                <div key={b.id} className="text-[11px] font-display font-bold tracking-wider drop-shadow" style={{ color: b.color }}>
                  {b.label} <span className="font-mono-tab text-[#eef4f8]">+{b.points}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Desktop Bottom Left: Health & Armour */}
      {!isTouch && (
        <div className="absolute bottom-4 left-4 gd-panel px-4 py-2.5 min-w-[220px]">
          <div className="flex items-center justify-between text-xs font-mono-tab">
            <span className="text-[#93a3b5] font-display tracking-wider">{t.armour}</span>
            <span className="text-[#22d3ee] font-bold">{hud.armour}</span>
          </div>
          <div className="h-2 bg-white/15 mt-1 overflow-hidden">
            <div className="h-full bg-[#22d3ee]" style={{ width: `${armPct}%` }} />
          </div>
          <div className="flex items-center justify-between text-xs font-mono-tab mt-2">
            <span className="text-[#93a3b5] font-display tracking-wider">{t.health}</span>
            <span className="font-bold text-sm" style={{ color: hud.lowHealth ? '#e52d3c' : hpColor }}>
              {hud.health}
            </span>
          </div>
          <div className="h-2.5 bg-white/15 mt-1 overflow-hidden">
            <div
              className="h-full"
              style={{ width: `${hpPct}%`, backgroundColor: hud.lowHealth ? '#e52d3c' : hpColor }}
            />
          </div>
        </div>
      )}

      {/* Bottom Right on Desktop (or compact upper-right below score on Touch): Weapon / Ammo / Grenades */}
      <div
        className={`absolute gd-panel px-3.5 py-2 ${
          isTouch ? 'right-3 top-[86px] min-w-[138px]' : 'bottom-4 right-4 min-w-[216px]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 text-[11px] font-display font-bold tracking-wider">
          <span className="text-[#22d3ee] truncate">{hud.activeWeaponName}</span>
          {hud.furyActive && <span className="text-[#e52d3c]">FURY {hud.furyTimeLeft.toFixed(1)}s</span>}
        </div>
        <div className="flex items-baseline justify-between mt-0.5">
          <div className="font-mono-tab leading-none">
            <span className={`font-bold ${isTouch ? 'text-xl' : 'text-3xl'} ${hud.ammoInMag === 0 ? 'text-[#e52d3c]' : 'text-[#eef4f8]'}`}>
              {hud.furyActive ? '∞' : hud.ammoInMag}
            </span>
            <span className="text-[#93a3b5] text-xs ml-1.5">/ {hud.ammoReserve}</span>
          </div>
          <div className="font-mono-tab text-xs text-[#eef4f8]">
            G:{hud.grenades}
          </div>
        </div>
        {hud.reloading && (
          <div className="h-1 bg-white/15 mt-1.5 overflow-hidden">
            <div className="h-full bg-[#22d3ee]" style={{ width: `${hud.reloadProgress * 100}%` }} />
          </div>
        )}
        {!isTouch && (
          <div className="flex items-center gap-2 mt-1.5 text-[10px] font-mono-tab text-[#93a3b5]">
            <span>1-2 ARMS</span>
            <span>·</span>
            <span className={hud.skylanceUnlocked ? 'text-[#22d3ee]' : 'opacity-40'}>
              3 SKYLANCE {hud.skylanceUnlocked ? '' : '(W4)'}
            </span>
            {hud.furyCharge >= 1 && !hud.furyActive && (
              <span className="ml-auto text-[#e52d3c] font-bold">[F] FURY</span>
            )}
          </div>
        )}
      </div>

      {/* Center Crosshair + FURY Radial Ring + Hit Markers (hidden inside optical scope) */}
      {!showLongbowScope && !showSkylanceOptic && !hud.respawning && (
        <div className="fixed inset-0 flex items-center justify-center pointer-events-none">
          <div className="relative w-12 h-12 flex items-center justify-center">
            {/* FURY radial progress ring (solo) */}
            {!isOnline && (
              <svg className="absolute inset-0 -rotate-90" viewBox="0 0 44 44">
                <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(238,244,248,0.14)" strokeWidth="2" />
                <circle
                  cx="22"
                  cy="22"
                  r="18"
                  fill="none"
                  stroke={hud.furyActive ? '#e52d3c' : hud.furyCharge >= 1 ? '#22d3ee' : 'rgba(34,211,238,0.65)'}
                  strokeWidth="2.5"
                  strokeDasharray={furyDash}
                  strokeDashoffset={furyOffset}
                />
              </svg>
            )}

            {/* Reticle ticks & center white dot (completely hidden while ADS / scope is open) */}
            {!hud.isAds && hud.adsBlend <= 0.25 && (
              <>
                <div className={`w-1 h-1 rounded-full ${hud.hitMarker === 'crit' ? 'bg-[#e52d3c]' : 'bg-[#eef4f8]'}`} />
                <div className="absolute top-2.5 w-[2px] h-2 bg-[#eef4f8]/80" />
                <div className="absolute bottom-2.5 w-[2px] h-2 bg-[#eef4f8]/80" />
                <div className="absolute left-2.5 h-[2px] w-2 bg-[#eef4f8]/80" />
                <div className="absolute right-2.5 h-[2px] w-2 bg-[#eef4f8]/80" />
              </>
            )}

            {/* Hit / Crit / Kill X marker */}
            {hud.hitMarker !== 'none' && (
              <svg className="absolute inset-0" viewBox="0 0 48 48">
                <path
                  d="M15 15 L20 20 M33 15 L28 20 M15 33 L20 28 M33 33 L28 28"
                  stroke={hud.hitMarker === 'normal' ? '#eef4f8' : '#e52d3c'}
                  strokeWidth={hud.hitMarker === 'kill' ? 3 : 2}
                  strokeLinecap="square"
                />
              </svg>
            )}
          </div>
        </div>
      )}

      {/* Skylance Lock-on Diamond */}
      {hud.lockState !== 'none' && (
        <div
          className="fixed w-12 h-12 -ml-6 -mt-6 pointer-events-none flex items-center justify-center"
          style={{ left: `${hud.lockScreenX * 100}%`, top: `${hud.lockScreenY * 100}%` }}
        >
          <div
            className="w-9 h-9 rotate-45 border-2"
            style={{
              borderColor: hud.lockState === 'locked' ? '#e52d3c' : '#22d3ee',
              transform: `rotate(45deg) scale(${1.25 - hud.lockProgress * 0.25})`,
            }}
          />
          <span className="absolute -bottom-4 text-[10px] font-mono-tab font-bold" style={{ color: hud.lockState === 'locked' ? '#e52d3c' : '#22d3ee' }}>
            {hud.lockState === 'locked' ? 'LOCKED' : 'LOCK'}
          </span>
        </div>
      )}

      {/* Damage Direction Arcs */}
      {hud.damageArcs.map((arc) => (
        <div
          key={arc.id}
          className="fixed left-1/2 top-1/2 w-36 h-36 -ml-[72px] -mt-[72px] pointer-events-none"
          style={{
            transform: `rotate(${(arc.angle * 180) / Math.PI}deg)`,
            opacity: Math.min(1, arc.life * 1.4),
          }}
        >
          <div className="mx-auto w-12 h-1.5 bg-[#e52d3c]" />
        </div>
      ))}

      {/* Off-screen threat arrows */}
      {hud.offscreenThreats.map((th) => (
        <div
          key={th.id}
          className="fixed left-1/2 top-1/2 w-48 h-48 -ml-24 -mt-24 pointer-events-none"
          style={{ transform: `rotate(${(th.angle * 180) / Math.PI}deg)` }}
        >
          <div
            className="mx-auto w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-b-[10px]"
            style={{ borderBottomColor: th.isAir ? '#22d3ee' : '#e52d3c' }}
          />
        </div>
      ))}

      {/* Interactive Onboarding Prompt */}
      {hud.onboardingStep >= 0 && hud.onboardingText && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 gd-panel-sm px-4 py-1.5 text-center">
          <div className="text-xs font-display font-bold tracking-wider text-[#22d3ee]">
            {hud.onboardingText}
          </div>
          {!isTouch && (
            <div className="text-[10px] font-mono-tab text-[#93a3b5] mt-0.5">
              WASD · Mouse · Space · Shift+C Slide · R Reload · G Frag · F Fury
            </div>
          )}
        </div>
      )}

      {/* Desktop Pointer Lock Hint */}
      {!isTouch && !hud.pointerLocked && hud.onboardingStep < 0 && (
        <button
          onClick={onLockAim}
          className="pointer-events-auto fixed bottom-4 left-1/2 -translate-x-1/2 gd-panel-sm px-4 py-1.5 text-xs font-display font-bold tracking-wider text-[#eef4f8] hover:border-[#22d3ee] cursor-pointer"
        >
          {t.clickToResume}
        </button>
      )}
    </div>
  );
}
