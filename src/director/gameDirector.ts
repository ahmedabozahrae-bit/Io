import {
  BonusFeedItem,
  DIFFICULTIES,
  Difficulty,
  EnemyType,
  GameMode,
  HEAT_TIERS,
  HeatTier,
  LightingState,
  UPGRADE_POOL,
  UpgradeDef,
} from '../core/types';

export interface WaveSpawnEntry {
  type: EnemyType;
  count: number;
}

export class GameDirector {
  public mode: GameMode = 'assault';
  public difficulty: Difficulty = 'veteran';
  public wave = 1;
  public waveTimer = 0;
  public waveState: 'fighting' | 'intermission' | 'victory' | 'defeat' = 'fighting';
  public intermissionTimer = 0;

  public spawnQueue: EnemyType[] = [];
  public spawnTimer = 0;

  public score = 0;
  public kills = 0;
  public headshots = 0;
  public shotsFired = 0;
  public shotsHit = 0;

  public heatPoints = 0;
  public heatDecayTimer = 0;
  public currentTierIdx = 0;
  public furyCharge = 0; // 0..1
  public furyActive = false;
  public furyTimeLeft = 0;

  public multiKillCount = 0;
  public multiKillTimer = 0;

  public bonusFeed: BonusFeedItem[] = [];
  private nextFeedId = 1;

  public activeUpgrades: string[] = [];
  public upgradeChoices: UpgradeDef[] = [];

  // Computed upgrade multipliers
  public dmgMult = 1;
  public magMult = 1;
  public reloadMult = 1;
  public critMultBonus = 1;
  public fireRateMult = 1;
  public speedMult = 1;
  public blastMult = 1;
  public magnetRange = 4;
  public furyGainMult = 1;
  public antiArmourMult = 1;
  public maxArmourBonus = 0;
  public maxHealthBonus = 0;
  public maxGrenadeBonus = 0;
  public armourRegenDelay = 4.0;

  // Onboarding (first 60 s interactive prompts)
  public onboardingActive = false;
  public onboardingStep = -1;
  public onboardingTimer = 0;

  public reset(mode: GameMode, difficulty: Difficulty, startOnboarding: boolean): void {
    this.mode = mode;
    this.difficulty = difficulty;
    this.wave = 1;
    this.waveTimer = 0;
    this.waveState = 'fighting';
    this.intermissionTimer = 0;
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.score = 0;
    this.kills = 0;
    this.headshots = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.heatPoints = 0;
    this.heatDecayTimer = 0;
    this.currentTierIdx = 0;
    this.furyCharge = 0;
    this.furyActive = false;
    this.furyTimeLeft = 0;
    this.multiKillCount = 0;
    this.multiKillTimer = 0;
    this.bonusFeed = [];
    this.activeUpgrades = [];
    this.upgradeChoices = [];
    this.recomputeModifiers();

    this.onboardingActive = startOnboarding;
    this.onboardingStep = startOnboarding ? 0 : -1;
    this.onboardingTimer = 0;
  }

  public getLightingForWave(wave: number): LightingState {
    const mod = ((wave - 1) % 10) + 1;
    if (mod <= 3) return 'afternoon';
    if (mod <= 7) return 'dusk';
    if (mod <= 9) return 'night';
    return 'storm';
  }

  public getWaveLabel(wave: number): string {
    if (wave % 10 === 0) return 'SKYBREAKER';
    const names = [
      'FIRST CONTACT',
      'BREACH LINE',
      'RUNWAY SWEEP',
      'AIR RAID',
      'IRON ROLL',
      'MORTAR RAIN',
      'NIGHTFALL',
      'GUNSHIP RUN',
      'FULL ASSAULT',
    ];
    return names[(wave - 1) % names.length];
  }

  public buildWaveQueue(wave: number): EnemyType[] {
    const diff = DIFFICULTIES[this.difficulty];
    const scale = diff.spawnCountMult * (wave > 10 ? 1 + (wave - 10) * 0.14 : 1);
    const list: EnemyType[] = [];
    const add = (t: EnemyType, n: number) => {
      const c = Math.max(1, Math.round(n * scale));
      for (let i = 0; i < c; i++) list.push(t);
    };

    const mod = ((wave - 1) % 10) + 1;
    if (mod === 1) {
      add('trooper', 5);
    } else if (mod === 2) {
      add('trooper', 5);
      add('rusher', 3);
    } else if (mod === 3) {
      add('trooper', 5);
      add('rusher', 3);
      add('pinwheel', 3);
    } else if (mod === 4) {
      add('trooper', 5);
      add('gnat', 3);
      add('rusher', 2);
      add('gunner', 1);
    } else if (mod === 5) {
      add('trooper', 4);
      add('pinwheel', 4);
      add('lobber', 2);
      add('vulture', 1);
    } else if (mod === 6) {
      add('trooper', 5);
      add('rusher', 4);
      add('bulwark', 1);
      add('gnat', 3);
    } else if (mod === 7) {
      add('trooper', 4);
      add('gunner', 2);
      add('lobber', 2);
      add('javelin', 1);
      add('mule', 1);
    } else if (mod === 8) {
      add('trooper', 5);
      add('rusher', 4);
      add('pinwheel', 4);
      add('vulture', 2);
      add('bulwark', 1);
    } else if (mod === 9) {
      add('gunner', 2);
      add('bulwark', 2);
      add('lobber', 2);
      add('javelin', 2);
      add('gnat', 4);
      add('mule', 1);
    } else {
      // Boss wave
      list.push('skybreaker');
      add('trooper', 4);
      add('gnat', 3);
    }

    // Shuffle non-boss entries
    if (mod !== 10) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = list[i];
        list[i] = list[j];
        list[j] = tmp;
      }
    }
    return list;
  }

  public getHeatTier(): { tier: HeatTier; index: number; progress: number } {
    let idx = 0;
    for (let i = HEAT_TIERS.length - 1; i >= 0; i--) {
      if (this.heatPoints >= HEAT_TIERS[i].threshold) {
        idx = i;
        break;
      }
    }
    const tier = HEAT_TIERS[idx];
    const next = HEAT_TIERS[idx + 1];
    const progress = next
      ? Math.min(1, (this.heatPoints - tier.threshold) / (next.threshold - tier.threshold))
      : 1;
    return { tier, index: idx, progress };
  }

  public registerKill(
    type: EnemyType,
    bonuses: {
      isCrit: boolean;
      isAir: boolean;
      isSliding: boolean;
      isAirborne: boolean;
      isLongRange: boolean;
      isSwapKill: boolean;
      isExplosive: boolean;
    }
  ): { heatTierRaised: boolean } {
    this.kills++;
    if (bonuses.isCrit) this.headshots++;

    this.multiKillCount++;
    this.multiKillTimer = 3.2;

    const basePts =
      type === 'skybreaker'
        ? 2500
        : type === 'bulwark'
          ? 450
          : type === 'mule' || type === 'vulture' || type === 'javelin'
            ? 320
            : type === 'gunner'
              ? 280
              : type === 'lobber'
                ? 210
                : 110;

    let heatAdd = 48;
    const tags: { label: string; pts: number; color: string }[] = [];
    if (bonuses.isCrit) { heatAdd += 28; tags.push({ label: 'CRITICAL', pts: 60, color: '#e52d3c' }); }
    if (bonuses.isAir) { heatAdd += 30; tags.push({ label: 'AIR KILL', pts: 80, color: '#22d3ee' }); }
    if (bonuses.isSliding) { heatAdd += 35; tags.push({ label: 'SLIDE KILL', pts: 90, color: '#22d3ee' }); }
    if (bonuses.isAirborne) { heatAdd += 32; tags.push({ label: 'AIRBORNE', pts: 85, color: '#eef4f8' }); }
    if (bonuses.isLongRange) { heatAdd += 26; tags.push({ label: 'LONG RANGE', pts: 70, color: '#eef4f8' }); }
    if (bonuses.isSwapKill) { heatAdd += 28; tags.push({ label: 'SWAP KILL', pts: 75, color: '#22d3ee' }); }
    if (bonuses.isExplosive) { heatAdd += 30; tags.push({ label: 'CHAIN BLAST', pts: 80, color: '#e52d3c' }); }
    if (this.multiKillCount >= 3) {
      heatAdd += 35;
      tags.push({ label: `MULTI x${this.multiKillCount}`, pts: 110, color: '#e52d3c' });
    }

    const oldIdx = this.currentTierIdx;
    this.heatPoints = Math.min(1100, this.heatPoints + heatAdd);
    this.heatDecayTimer = 3.2;
    const { tier, index } = this.getHeatTier();
    this.currentTierIdx = index;

    if (!this.furyActive) {
      this.furyCharge = Math.min(1, this.furyCharge + (heatAdd / 520) * this.furyGainMult);
    }

    const diffMult = DIFFICULTIES[this.difficulty].scoreMult;
    const totalPts = Math.round(
      (basePts + tags.reduce((acc, t) => acc + t.pts, 0)) * tier.multiplier * diffMult
    );
    this.score += totalPts;

    if (tags.length > 0) {
      const top = tags[0];
      this.bonusFeed.unshift({
        id: this.nextFeedId++,
        label: top.label,
        points: totalPts,
        color: top.color,
      });
    } else {
      this.bonusFeed.unshift({
        id: this.nextFeedId++,
        label: type.toUpperCase(),
        points: totalPts,
        color: '#eef4f8',
      });
    }
    if (this.bonusFeed.length > 4) this.bonusFeed.length = 4;

    return { heatTierRaised: index > oldIdx };
  }

  public onPlayerHit(): void {
    this.heatPoints = Math.max(0, this.heatPoints - 85);
    this.currentTierIdx = this.getHeatTier().index;
  }

  public activateFury(): boolean {
    if (this.furyActive || this.furyCharge < 1) return false;
    this.furyActive = true;
    this.furyTimeLeft = 8.0;
    this.furyCharge = 0;
    return true;
  }

  public rollUpgradeChoices(): UpgradeDef[] {
    const pool = [...UPGRADE_POOL];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    this.upgradeChoices = pool.slice(0, 3);
    return this.upgradeChoices;
  }

  public applyUpgrade(id: string): void {
    this.activeUpgrades.push(id);
    this.recomputeModifiers();
    this.upgradeChoices = [];
  }

  private recomputeModifiers(): void {
    const count = (id: string) => this.activeUpgrades.filter((x) => x === id).length;
    this.dmgMult = 1 + count('hot_rounds') * 0.15;
    this.magMult = 1 + count('extended_mags') * 0.25;
    this.reloadMult = 1 + count('fast_hands') * 0.25;
    this.critMultBonus = 1 + count('razor_optic') * 0.25;
    this.fireRateMult = 1 + count('rapid_bolt') * 0.15;
    this.maxArmourBonus = count('ceramic_plates') * 35;
    this.armourRegenDelay = Math.max(1.5, 4.0 - count('fast_capacitor') * 1.2);
    this.maxHealthBonus = count('field_medkit') * 25;
    this.speedMult = 1 + count('servo_boots') * 0.14;
    this.maxGrenadeBonus = count('deep_satchel') * 2;
    this.blastMult = 1 + count('blast_radius') * 0.35;
    this.magnetRange = 4 + count('wide_magnet') * 5;
    this.furyGainMult = 1 + count('heat_sink') * 0.3;
    this.antiArmourMult = 1 + count('air_killer') * 0.3;
  }

  public tick(dt: number): void {
    if (this.waveState === 'fighting') {
      this.waveTimer += dt;
    }
    if (this.multiKillTimer > 0) {
      this.multiKillTimer -= dt;
      if (this.multiKillTimer <= 0) this.multiKillCount = 0;
    }
    if (this.furyActive) {
      this.furyTimeLeft -= dt;
      if (this.furyTimeLeft <= 0) {
        this.furyActive = false;
        this.furyTimeLeft = 0;
      }
    }
    if (this.heatDecayTimer > 0) {
      this.heatDecayTimer -= dt;
    } else if (this.heatPoints > 0) {
      const decayRate = this.activeUpgrades.includes('heat_sink') ? 22 : 34;
      this.heatPoints = Math.max(0, this.heatPoints - decayRate * dt);
      this.currentTierIdx = this.getHeatTier().index;
    }
    if (this.onboardingActive) {
      this.onboardingTimer += dt;
      if (this.onboardingTimer > 60) {
        this.onboardingActive = false;
        this.onboardingStep = -1;
      }
    }
  }
}
