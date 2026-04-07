import { Injectable } from '@angular/core';
import Konva from 'konva';
import { KonvaService } from './konva.service';
import { ConnectRulesService } from '../items/connect/connect-rules.service';
import type { AnchorSide, ConnectOptions } from '../items/connect/connect-item.model';
export type { AnchorSide, ConnectOptions } from '../items/connect/connect-item.model';

type NormalizedConnectOptions = Required<Pick<ConnectOptions, 'smart'>> & {
  from?: AnchorSide;
  to?: AnchorSide;
};

@Injectable({
  providedIn: 'root',
})
export class KonvaConnectService {
  private readonly nodeWidth = 80;
  private readonly nodeHeight = 40;
  private readonly workflowNodeName = 'workflow-node';
  private readonly outHandleName = 'node-out-handle';
  private readonly targetHitPadding = 30;

  private previewArrow: Konva.Arrow | null = null;
  private previewSourceNode: Konva.Group | null = null;
  private previewHoverTarget: Konva.Group | null = null;
  private readonly connectionBindings = new Map<
    Konva.Arrow,
    { a: Konva.Group; b: Konva.Group; update: () => void }
  >();

  private selectedArrow: Konva.Arrow | null = null;
  private selectionDeleteGroup: Konva.Group | null = null;
  private deleteControlWired = false;
  private stageDeselectWired = false;
  private stageGlobalRefreshWired = false;

  constructor(
    private konva: KonvaService,
    private rules: ConnectRulesService
  ) {}

  registerConnectableNode(node: Konva.Group): void {
    const existingHandle = node.findOne<Konva.Circle>(`.${this.outHandleName}`);
    if (existingHandle) return;

    const handle = new Konva.Circle({
      name: this.outHandleName,
      x: this.nodeWidth,
      y: this.nodeHeight / 2,
      radius: 5,
      fill: '#1d4ed8',
      stroke: '#ffffff',
      strokeWidth: 1,
      opacity: 0.95,
    });

    handle.on('mousedown touchstart', (e) => {
      e.cancelBubble = true;
      this.startPreview(node);
    });

    node.on('mouseenter.connectUi', () => {
      handle.visible(true);
      this.konva.getLayer().batchDraw();
    });

    node.on('mouseleave.connectUi', () => {
      if (this.previewSourceNode !== node) {
        handle.visible(true);
      }
      this.konva.getLayer().batchDraw();
    });

    node.add(handle);
  }

  connect(
    a: Konva.Group,
    b: Konva.Group,
    options?: ConnectOptions
  ): Konva.Arrow | null {
    if (!this.rules.canConnectInContainerFlow(a, b)) {
      return null;
    }

    const opts = this.normalizeConnectOptions(options);
    const arrow = new Konva.Arrow({
      name: 'workflow-connection',
      points: this.getPoints(a, b, opts),
      pointerLength: 10,
      pointerWidth: 10,
      stroke: 'black',
      fill: 'black',
      hitStrokeWidth: 14,
    });

    const update = () => {
      if (!this.rules.canConnectInContainerFlow(a, b)) {
        arrow.visible(false);
        if (this.selectedArrow === arrow) {
          this.deselectConnection();
        }
        this.konva.getLayer().batchDraw();
        return;
      }
      arrow.visible(true);
      arrow.points(this.getPoints(a, b, opts));
      if (this.selectedArrow === arrow) {
        this.positionDeleteControl(arrow);
      }
      this.konva.getLayer().batchDraw();
    };

    a.on('dragmove.connectLine', update);
    b.on('dragmove.connectLine', update);
    this.onAncestorDrag(a, update);
    this.onAncestorDrag(b, update);
    this.connectionBindings.set(arrow, { a, b, update });

    arrow.on('click tap', (e) => {
      e.cancelBubble = true;
      this.selectConnection(arrow);
    });

    this.ensureDeleteControl();
    this.ensureStageDeselectListener();
    this.ensureGlobalConnectionRefresh();

    this.konva.getLayer().add(arrow);
    this.konva.getLayer().draw();
    return arrow;
  }

  removeConnection(arrow: Konva.Arrow | null): void {
    if (!arrow) return;

    if (this.selectedArrow === arrow) {
      this.deselectConnection();
    }

    const binding = this.connectionBindings.get(arrow);
    if (binding) {
      binding.a.off('dragmove.connectLine', binding.update);
      binding.b.off('dragmove.connectLine', binding.update);
      this.detachAncestorDrag(binding.a, binding.update);
      this.detachAncestorDrag(binding.b, binding.update);
      this.connectionBindings.delete(arrow);
    }

    arrow.destroy();
    this.konva.getLayer().batchDraw();
  }

  getInvalidConnectionsForMainGroupItem(item: Konva.Group): Konva.Arrow[] {
    const invalid: Konva.Arrow[] = [];
    this.connectionBindings.forEach((binding, arrow) => {
      const ownerA = this.rules.findMainGroupOwnerItem(binding.a);
      const ownerB = this.rules.findMainGroupOwnerItem(binding.b);
      if (ownerA !== item && ownerB !== item) return;
      if (!this.rules.canConnectInContainerFlow(binding.a, binding.b)) {
        invalid.push(arrow);
      }
    });
    return invalid;
  }

  removeConnections(arrows: Konva.Arrow[]): void {
    arrows.forEach((arrow) => this.removeConnection(arrow));
  }

  private selectConnection(arrow: Konva.Arrow): void {
    this.selectedArrow = arrow;
    const g = this.ensureDeleteControl();
    g.visible(true);
    g.moveToTop();
    this.positionDeleteControl(arrow);
    this.konva.getLayer().batchDraw();
  }

  private deselectConnection(): void {
    this.selectedArrow = null;
    if (this.selectionDeleteGroup) {
      this.selectionDeleteGroup.visible(false);
    }
    this.konva.getLayer().batchDraw();
  }

  private positionDeleteControl(arrow: Konva.Arrow): void {
    const g = this.selectionDeleteGroup;
    if (!g) return;
    const pts = arrow.points();
    if (pts.length < 4) return;
    const mx = (pts[0] + pts[2]) / 2;
    const my = (pts[1] + pts[3]) / 2;
    g.position({ x: mx, y: my });
  }

  private ensureDeleteControl(): Konva.Group {
    if (this.selectionDeleteGroup) {
      return this.selectionDeleteGroup;
    }

    const r = 10;
    const g = new Konva.Group({
      name: 'connection-delete-btn',
      visible: false,
      listening: true,
    });

    g.add(
      new Konva.Circle({
        radius: r,
        fill: '#ffffff',
        stroke: '#dc2626',
        strokeWidth: 2,
      })
    );

    const inset = 4;
    g.add(
      new Konva.Line({
        points: [-r + inset, -r + inset, r - inset, r - inset],
        stroke: '#dc2626',
        strokeWidth: 2,
        lineCap: 'round',
      })
    );
    g.add(
      new Konva.Line({
        points: [r - inset, -r + inset, -r + inset, r - inset],
        stroke: '#dc2626',
        strokeWidth: 2,
        lineCap: 'round',
      })
    );

    if (!this.deleteControlWired) {
      this.deleteControlWired = true;
      g.on('click.deleteCtl tap.deleteCtl', (e) => {
        e.cancelBubble = true;
        if (this.selectedArrow) {
          this.removeConnection(this.selectedArrow);
        }
      });
    }

    this.konva.getLayer().add(g);
    this.selectionDeleteGroup = g;
    return g;
  }

  private ensureStageDeselectListener(): void {
    if (this.stageDeselectWired) return;
    const stage = this.konva.getStage();
    if (!stage) return;
    this.stageDeselectWired = true;

    stage.on('click.edgeDeselect tap.edgeDeselect', (e) => {
      let t: Konva.Node | null = e.target as Konva.Node;
      while (t) {
        if (t.name() === 'connection-delete-btn') return;
        if (t.getClassName() === 'Arrow' && this.connectionBindings.has(t as Konva.Arrow)) {
          return;
        }
        t = t.getParent();
      }
      this.deselectConnection();
    });
  }

  private ensureGlobalConnectionRefresh(): void {
    if (this.stageGlobalRefreshWired) return;
    const stage = this.konva.getStage();
    if (!stage) return;
    this.stageGlobalRefreshWired = true;

    stage.on('dragmove.connectGlobal dragend.connectGlobal', (e) => {
      // When panning the whole canvas (Stage drag), arrows move with stage already.
      // Recomputing points here causes visual drift.
      if (e.target === stage) {
        return;
      }
      this.refreshAllConnections();
    });
  }

  private refreshAllConnections(): void {
    this.connectionBindings.forEach((binding) => {
      binding.update();
    });
    this.konva.getLayer().batchDraw();
  }

  private startPreview(sourceNode: Konva.Group): void {
    this.cleanupPreview();

    const pointer = this.getPointerOnLayer();
    const start = this.getAnchorAbsolute(sourceNode, 'right');
    const end = pointer ?? start;

    this.previewSourceNode = sourceNode;
    this.previewArrow = new Konva.Arrow({
      points: [start.x, start.y, end.x, end.y],
      pointerLength: 8,
      pointerWidth: 8,
      stroke: '#2563eb',
      fill: '#2563eb',
      dash: [4, 4],
    });

    this.konva.getLayer().add(this.previewArrow);
    this.konva.getLayer().batchDraw();

    this.konva.getStage().on('mousemove.connectPreview touchmove.connectPreview', () => {
      if (!this.previewArrow || !this.previewSourceNode) return;
      const p = this.getPointerOnLayer();
      if (!p) return;
      const s = this.getAnchorAbsolute(this.previewSourceNode, 'right');
      this.previewArrow.points([s.x, s.y, p.x, p.y]);
      this.updatePreviewHoverTarget(this.pickTargetNodeAtPointer(this.previewSourceNode));
      this.konva.getLayer().batchDraw();
    });

    this.konva.getStage().on('mouseup.connectPreview touchend.connectPreview', () => {
      const source = this.previewSourceNode;
      const target = this.pickTargetNodeAtPointer(source);
      this.cleanupPreview();
      if (!source || !target || source === target) return;
      this.connect(source, target, { smart: true });
    });
  }

  private cleanupPreview(): void {
    this.konva.getStage().off('.connectPreview');
    this.clearPreviewHoverTarget();
    if (this.previewArrow) {
      this.previewArrow.destroy();
      this.previewArrow = null;
    }
    this.previewSourceNode = null;
    this.konva.getLayer().batchDraw();
  }

  private pickTargetNodeAtPointer(sourceNode: Konva.Group | null): Konva.Group | null {
    const p = this.getPointerOnLayer();
    if (!p) return null;

    const candidates = this.konva
      .getLayer()
      .find<Konva.Group>('Group')
      .filter(
        (node) =>
          node.name() === this.workflowNodeName &&
          node !== sourceNode
      );

    let best: Konva.Group | null = null;
    let bestDistSq = Number.POSITIVE_INFINITY;

    for (const node of candidates) {
      const rect = this.getSelectableRect(node);
      if (!rect) continue;
      const box = rect.getClientRect({
        skipTransform: false,
        relativeTo: this.konva.getLayer(),
      });

      const inExpanded =
        p.x >= box.x - this.targetHitPadding &&
        p.x <= box.x + box.width + this.targetHitPadding &&
        p.y >= box.y - this.targetHitPadding &&
        p.y <= box.y + box.height + this.targetHitPadding;

      if (!inExpanded) continue;

      const cx = box.x + box.width / 2;
      const cy = box.y + box.height / 2;
      const dx = p.x - cx;
      const dy = p.y - cy;
      const distSq = dx * dx + dy * dy;

      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        best = node;
      }
    }

    return best;
  }

  private getPointerOnLayer(): { x: number; y: number } | null {
    const pointer = this.konva.getStage().getPointerPosition();
    if (!pointer) return null;
    const layer = this.konva.getLayer();
    const inverted = layer.getAbsoluteTransform().copy().invert();
    return inverted.point(pointer);
  }

  private updatePreviewHoverTarget(target: Konva.Group | null): void {
    if (this.previewHoverTarget === target) return;
    this.clearPreviewHoverTarget();
    if (!target) return;
    const rect = this.getSelectableRect(target);
    if (!rect) return;

    rect.setAttr('previewHoverOrigStroke', rect.stroke());
    rect.setAttr('previewHoverOrigStrokeWidth', rect.strokeWidth());
    rect.stroke('#22C55E');
    rect.strokeWidth(Math.max(2, rect.strokeWidth() + 1));
    this.previewHoverTarget = target;
  }

  private clearPreviewHoverTarget(): void {
    if (!this.previewHoverTarget) return;
    const rect = this.getSelectableRect(this.previewHoverTarget);
    if (rect) {
      const origStroke = rect.getAttr('previewHoverOrigStroke');
      const origStrokeWidth = rect.getAttr('previewHoverOrigStrokeWidth');
      if (typeof origStroke === 'string') rect.stroke(origStroke);
      if (typeof origStrokeWidth === 'number') rect.strokeWidth(origStrokeWidth);
    }
    this.previewHoverTarget = null;
  }

  private getSelectableRect(item: Konva.Group): Konva.Rect | null {
    const containerRect = item.findOne<Konva.Rect>('.container-box');
    if (containerRect) return containerRect;
    return item.findOne<Konva.Rect>('Rect') ?? null;
  }

  private onAncestorDrag(node: Konva.Node, update: () => void): void {
    let p: Konva.Node | null = node.getParent();
    while (p) {
      if (p.getClassName() === 'Group') {
        p.on('dragmove.connectLine', update);
      }
      p = p.getParent();
    }
  }

  private detachAncestorDrag(node: Konva.Node, update: () => void): void {
    let p: Konva.Node | null = node.getParent();
    while (p) {
      if (p.getClassName() === 'Group') {
        p.off('dragmove.connectLine', update);
      }
      p = p.getParent();
    }
  }

  private normalizeConnectOptions(options?: ConnectOptions): NormalizedConnectOptions {
    const smart =
      options?.smart !== false &&
      options?.from === undefined &&
      options?.to === undefined;
    return {
      smart,
      from: options?.from,
      to: options?.to,
    };
  }

  private getPoints(
    a: Konva.Group,
    b: Konva.Group,
    opts: NormalizedConnectOptions
  ): number[] {
    const flowSides = this.rules.getContainerFlowAnchorSides(a, b);
    if (flowSides) {
      const start = this.getAnchorAbsolute(a, flowSides.from);
      const end = this.getAnchorAbsolute(b, flowSides.to);
      return [start.x, start.y, end.x, end.y];
    }

    let fromSide = opts.from;
    let toSide = opts.to;

    if (opts.smart && (fromSide === undefined || toSide === undefined)) {
      const pick = this.smartAnchorSides(a, b);
      fromSide = fromSide ?? pick.from;
      toSide = toSide ?? pick.to;
    }

    fromSide = fromSide ?? 'right';
    toSide = toSide ?? 'left';

    const start = this.getAnchorAbsolute(a, fromSide);
    const end = this.getAnchorAbsolute(b, toSide);
    return [start.x, start.y, end.x, end.y];
  }

  private smartAnchorSides(
    a: Konva.Group,
    b: Konva.Group
  ): { from: AnchorSide; to: AnchorSide } {
    const ca = this.getNodeCenterAbs(a);
    const cb = this.getNodeCenterAbs(b);
    const dx = cb.x - ca.x;
    const dy = cb.y - ca.y;
    const from = this.sideFromVector(dx, dy);
    return { from, to: this.oppositeSide(from) };
  }

  private sideFromVector(dx: number, dy: number): AnchorSide {
    const ax = Math.abs(dx);
    const ay = Math.abs(dy);
    if (ax >= ay) return dx >= 0 ? 'right' : 'left';
    return dy >= 0 ? 'bottom' : 'top';
  }

  private oppositeSide(s: AnchorSide): AnchorSide {
    switch (s) {
      case 'left':
        return 'right';
      case 'right':
        return 'left';
      case 'top':
        return 'bottom';
      case 'bottom':
        return 'top';
    }
  }

  private getNodeCenterAbs(node: Konva.Group): { x: number; y: number } {
    const p = node.getAbsolutePosition();
    return { x: p.x + this.nodeWidth / 2, y: p.y + this.nodeHeight / 2 };
  }

  private getAnchorAbsolute(node: Konva.Group, side: AnchorSide): { x: number; y: number } {
    const p = node.getAbsolutePosition();
    const hw = this.nodeWidth / 2;
    const hh = this.nodeHeight / 2;
    const cx = p.x + hw;
    const cy = p.y + hh;
    switch (side) {
      case 'left':
        return { x: p.x, y: cy };
      case 'right':
        return { x: p.x + this.nodeWidth, y: cy };
      case 'top':
        return { x: cx, y: p.y };
      case 'bottom':
        return { x: cx, y: p.y + this.nodeHeight };
    }
  }
}
