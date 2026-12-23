/**
 * Custom Tooltip System
 * Supports hover (default) and click triggers with one shared appearance.
 * 
 * Usage:
 * <span data-tooltip="Your tooltip text">Hover me</span>
 * <span data-tooltip="Your tooltip text" data-tooltip-trigger="click">Click me</span>
 */

class TooltipSystem {
  constructor(hoverDelay = 500) { 
    this.tooltips = new Map();
    this.tooltipElement = null;
    this.activeTooltip = null;
    this.activeTooltipNode = null;
    this.hoverDelay = hoverDelay; 
    this.showTimer = null;        
    this.init();
  }

  init() {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.setup());
    } else {
      this.setup();
    }

    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-tooltip]') || e.target.closest('.tooltip')) {
        return;
      }
      if (this.activeTooltip || this.showTimer) { 
        this.hide();
      }
    }, true);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && (this.activeTooltip || this.showTimer)) { 
        this.hide();
      }
    });

    const repositionActiveTooltip = () => {
      if (this.activeTooltip && this.activeTooltipNode) {
        this.positionTooltip(this.activeTooltipNode, this.activeTooltip);
      }
    };
    window.addEventListener('resize', repositionActiveTooltip);
    window.addEventListener('scroll', repositionActiveTooltip, true);
  }

  setup() {
    this.processElements(document);
    this.observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === 'attributes') {
          this.attachTooltip(mutation.target);
          return;
        }
        mutation.addedNodes.forEach((node) => this.processElements(node));
      });
    });
    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['title']
    });
  }

  processElements(root) {
    if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) return;
    if (root.nodeType === Node.ELEMENT_NODE && root.matches('[data-tooltip], [title]')) {
      this.attachTooltip(root);
    }
    root.querySelectorAll('[data-tooltip], [title]').forEach((element) => {
      this.attachTooltip(element);
    });
  }

  attachTooltip(element) {
    const nativeTitle = element.getAttribute('title');
    const text = nativeTitle || element.getAttribute('data-tooltip');
    const trigger = element.getAttribute('data-tooltip-trigger') || 'hover';

    if (!text) return;
    if (nativeTitle) {
      element.setAttribute('data-tooltip', nativeTitle);
      element.removeAttribute('title');
    }

    const existing = this.tooltips.get(element);
    if (existing) {
      existing.text = text;
      existing.trigger = trigger;
      return;
    }

    this.tooltips.set(element, { text, trigger });

    if (trigger === 'hover') {
      element.addEventListener('mouseenter', () => {
        
        this.clearShowTimer();
        this.showTimer = setTimeout(() => {
          this.showTimer = null;
          this.show(element);
        }, this.hoverDelay);
      });

      element.addEventListener('mouseleave', () => {
        this.clearShowTimer(); 
        this.hide();
      });
    } else if (trigger === 'click') {
      element.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        this.clearShowTimer();
        if (this.activeTooltip === element) {
          this.hide();
        } else {
          this.show(element);
        }
        return false;
      });
    }
  }


  clearShowTimer() {
    if (this.showTimer) {
      clearTimeout(this.showTimer);
      this.showTimer = null;
    }
  }

  show(element) {
    this.clearShowTimer(); 

    if (this.activeTooltip && this.activeTooltip !== element) {
      this.hide();
    }

    this.activeTooltip = element;
    const data = this.tooltips.get(element);
    if (!data) return;

    let tooltip = this.tooltipElement;
    if (!tooltip) {
      tooltip = document.createElement('div');
      document.body.appendChild(tooltip);
      this.tooltipElement = tooltip;
    }

    tooltip.className = 'tooltip';
  tooltip.style.width = '';
    tooltip.textContent = data.text;
    const textRange = document.createRange();
    textRange.selectNodeContents(tooltip);
    const lineHeight = parseFloat(getComputedStyle(tooltip).lineHeight);
    const isMultiline = textRange.getBoundingClientRect().height > lineHeight * 1.5;
    tooltip.classList.toggle('tooltip-multiline', isMultiline);
    if (isMultiline) {
      const lineWidths = Array.from(textRange.getClientRects(), (rect) => rect.width);
      const widestLine = Math.max(...lineWidths);
      const styles = getComputedStyle(tooltip);
      const horizontalPadding = parseFloat(styles.paddingLeft) + parseFloat(styles.paddingRight);
      tooltip.style.width = Math.ceil(widestLine + horizontalPadding) + 'px';
    }
    tooltip.classList.add('tooltip-visible');
    this.activeTooltipNode = tooltip;

    this.positionTooltip(tooltip, element);
  }

  hide() {
    this.clearShowTimer(); // hide tooltip with esc
    if (!this.activeTooltip) return;

    if (this.activeTooltipNode) {
      const tooltip = this.activeTooltipNode;
      tooltip.classList.remove('tooltip-visible');
    }

    this.activeTooltip = null;
    this.activeTooltipNode = null;
  }

  positionTooltip(tooltip, element) {
    requestAnimationFrame(() => {
      if (this.activeTooltip !== element) return;
      const rect = element.getBoundingClientRect();
      const tooltipRect = tooltip.getBoundingClientRect();
      const margin = 10;
      const gap = 10;
      const spaceAbove = rect.top - margin;
      const spaceBelow = window.innerHeight - rect.bottom - margin;
      const placeBelow = spaceAbove < tooltipRect.height + gap
        && (spaceBelow >= tooltipRect.height + gap || spaceBelow > spaceAbove);
      tooltip.classList.toggle('tooltip-below', placeBelow);
      const maxTop = Math.max(margin, window.innerHeight - tooltipRect.height - margin);
      const desiredTop = placeBelow
        ? rect.bottom + gap
        : rect.top - tooltipRect.height - gap;
      const maxLeft = Math.max(margin, window.innerWidth - tooltipRect.width - margin);
      const desiredLeft = rect.left + (rect.width - tooltipRect.width) / 2;
      const left = Math.max(margin, Math.min(desiredLeft, maxLeft));

      tooltip.style.top = Math.max(margin, Math.min(desiredTop, maxTop)) + 'px';
      tooltip.style.left = left + 'px';
    });
  }

  static add(element, text, trigger = 'hover') {
    if (!element) return;
    element.setAttribute('data-tooltip', text);
    element.setAttribute('data-tooltip-trigger', trigger);
    
    if (window.tooltipSystem) {
      window.tooltipSystem.attachTooltip(element);
    }
  }

  static remove(element) {
    if (!element) return;
    element.removeAttribute('data-tooltip');
    element.removeAttribute('data-tooltip-trigger');
    
    if (window.tooltipSystem) {
      window.tooltipSystem.tooltips.delete(element);
    }
  }
}

// delay
window.tooltipSystem = new TooltipSystem(500);
