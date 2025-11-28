import { ObservableStore } from '@/shared/globalStore/store/ObservableStore';
import { IndicatorConfig, IndicatorType, INDICATOR_DEFAULTS, getNextColor } from '@/features/crypto/services/indicators';

export class IndicatorStore extends ObservableStore {
  indicators: IndicatorConfig[] = [];
  isAddMenuOpen: boolean = false;

  addIndicator(type: IndicatorType) {
    const defaults = INDICATOR_DEFAULTS[type];
    const usedColors = this.indicators.map((i) => i.color);
    
    const newIndicator: IndicatorConfig = {
      id: `${type}-${Date.now()}`,
      type,
      params: { ...defaults.params },
      color: getNextColor(usedColors),
      visible: true,
    };
    
    this.indicators = [...this.indicators, newIndicator];
    this.isAddMenuOpen = false;
  }

  removeIndicator(id: string) {
    this.indicators = this.indicators.filter((i) => i.id !== id);
  }

  updateIndicatorParams(id: string, params: Record<string, number>) {
    this.indicators = this.indicators.map((i) =>
      i.id === id ? { ...i, params: { ...i.params, ...params } } : i
    );
  }

  updateIndicatorColor(id: string, color: string) {
    this.indicators = this.indicators.map((i) =>
      i.id === id ? { ...i, color } : i
    );
  }

  toggleIndicatorVisibility(id: string) {
    this.indicators = this.indicators.map((i) =>
      i.id === id ? { ...i, visible: !i.visible } : i
    );
  }

  setAddMenuOpen(isOpen: boolean) {
    this.isAddMenuOpen = isOpen;
  }

  clearAllIndicators() {
    this.indicators = [];
  }
}
