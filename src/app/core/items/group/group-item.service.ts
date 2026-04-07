import { Injectable } from '@angular/core';
import Konva from 'konva';
import { KonvaDrawService } from '../../services/konva-draw.service';
import { KonvaConnectService } from '../../services/konva-connect.service';
import { AppUtilsService } from '../../utils/app-utils.service';

@Injectable({
  providedIn: 'root',
})
export class GroupItemService {
  private readonly mainGroupItemAttr = 'mainGroupItem';
  private readonly mainGroupFrameName = 'main-group-frame';
  private readonly mainGroupRowAttr = 'mainGroupRow';
  private readonly mainGroupColAttr = 'mainGroupCol';
  private readonly mainGroupPaddingX = 24;
  private readonly mainGroupPaddingY = 24;
  private readonly mainGroupRowGap = 24;
  private readonly mainGroupColGap = 16;
  private readonly mainGroupDropIndicatorName = 'main-group-drop-indicator';

  constructor(
    private draw: KonvaDrawService,
    private connect: KonvaConnectService,
    private appUtils: AppUtilsService
  ) {}

  createContainer(
    x: number,
    y: number,
    label: string,
    color: string = '#007bff'
  ): Konva.Group {
    return this.draw.createContainer(x, y, label, color);
  }

  attachItemToMainGroup(mainGroup: Konva.Group, item: Konva.Group): void {
    this.ensureMainGroupFrame(mainGroup);
    const abs = item.getAbsolutePosition();
    mainGroup.add(item);
    item.setAttr(this.mainGroupItemAttr, true);
    const nextRow = this.getMaxMainGroupRow(mainGroup) + 1;
    item.setAttr(this.mainGroupRowAttr, nextRow);
    item.setAttr(this.mainGroupColAttr, 0);
    this.bindMainGroupStackDrag(mainGroup, item);
    item.position({
      x: abs.x - mainGroup.getAbsolutePosition().x,
      y: abs.y - mainGroup.getAbsolutePosition().y,
    });
    this.relayoutMainGroup(mainGroup);
  }

  setMainGroupRows(mainGroup: Konva.Group, rows: Konva.Group[][]): void {
    this.ensureMainGroupFrame(mainGroup);
    const assigned = new Set<Konva.Group>();

    rows.forEach((rowItems, row) => {
      rowItems.forEach((item, col) => {
        const abs = item.getAbsolutePosition();
        if (item.getParent() !== mainGroup) {
          mainGroup.add(item);
        }
        assigned.add(item);
        item.setAttr(this.mainGroupItemAttr, true);
        item.setAttr(this.mainGroupRowAttr, row);
        item.setAttr(this.mainGroupColAttr, col);
        this.bindMainGroupStackDrag(mainGroup, item);
        item.position({
          x: abs.x - mainGroup.getAbsolutePosition().x,
          y: abs.y - mainGroup.getAbsolutePosition().y,
        });
      });
    });

    // Any existing root item not explicitly assigned will be appended
    // as single-item rows to prevent row/col collisions (visual overlap).
    const unassigned = this.getMainGroupItems(mainGroup).filter(
      (item) => !assigned.has(item)
    );
    let nextRow = rows.length;
    for (const item of unassigned) {
      item.setAttr(this.mainGroupRowAttr, nextRow);
      item.setAttr(this.mainGroupColAttr, 0);
      this.bindMainGroupStackDrag(mainGroup, item);
      nextRow += 1;
    }

    this.relayoutMainGroup(mainGroup);
  }

  relayoutMainGroup(mainGroup: Konva.Group): void {
    const frame = this.ensureMainGroupFrame(mainGroup);
    const rows = this.getMainGroupRows(mainGroup);
    const metrics = rows.map((rowItems) => {
      let width = 0;
      let height = 40;
      rowItems.forEach((item, idx) => {
        const size = this.getMainGroupItemSize(item);
        width += size.width;
        if (idx < rowItems.length - 1) width += this.mainGroupColGap;
        height = Math.max(height, size.height);
      });
      return { width, height };
    });

    const maxRowWidth = metrics.reduce((m, r) => Math.max(m, r.width), 0);
    const frameW = Math.max(320, maxRowWidth + this.mainGroupPaddingX * 2);

    let y = this.mainGroupPaddingY;
    rows.forEach((rowItems, rowIdx) => {
      const rowWidth = metrics[rowIdx]?.width ?? 0;
      const rowHeight = metrics[rowIdx]?.height ?? 40;
      let x = this.mainGroupPaddingX + (maxRowWidth - rowWidth) / 2;

      rowItems.forEach((item, idx) => {
        item.position({ x, y });
        item.fire('dragmove');
        const size = this.getMainGroupItemSize(item);
        x += size.width;
        if (idx < rowItems.length - 1) x += this.mainGroupColGap;
      });

      y += rowHeight + this.mainGroupRowGap;
    });

    const frameH = Math.max(120, y - this.mainGroupRowGap + this.mainGroupPaddingY);
    frame.width(frameW);
    frame.height(frameH);
    frame.moveToBottom();

    const parentLayer = mainGroup.getLayer();
    if (parentLayer) {
      parentLayer.batchDraw();
    }

    this.logRowsAfterDelay(mainGroup, 1000);
  }

  addNodeToContainer(container: Konva.Group, node: Konva.Group): void {
    this.draw.addNodeToContainer(container, node);
  }

  setContainerLanes(container: Konva.Group, lanes: Konva.Group[][]): void {
    this.draw.setContainerLanes(container, lanes);
  }

  private bindMainGroupStackDrag(mainGroup: Konva.Group, item: Konva.Group): void {
    item.off('.mainGroupStack');

    item.on('dragstart.mainGroupStack', () => {
      item.moveToTop();
      this.ensureDropIndicator(mainGroup).visible(true);
      this.updateDropIndicator(mainGroup, item.y());
    });

    item.on('dragmove.mainGroupStack', () => {
      if (!item.isDragging()) return;
      this.updateDropIndicator(mainGroup, item.y());
      const parentLayer = mainGroup.getLayer();
      if (parentLayer) {
        parentLayer.batchDraw();
      }
    });

    item.on('dragend.mainGroupStack', () => {
      const prevRows = this.getMainGroupRows(mainGroup).map((row) => [...row]);
      this.moveItemByDrop(mainGroup, item);
      const invalidConnections = this.connect.getInvalidConnectionsForMainGroupItem(item);
      if (invalidConnections.length === 0) {
        this.relayoutMainGroup(mainGroup);
        this.hideDropIndicator(mainGroup);
        return;
      }

      this.appUtils.showAlertDialog({
        header: 'ยืนยันการย้าย',
        message: "ทำการย้าย node ที่กำลังเชื่อมต่อ ถ้ากด 'ยืนยัน' จะทำการลบการเชื่อมต่อ",
        acceptLabel: 'ยืนยันการย้าย',
        rejectLabel: 'ยกเลิก',
        acceptCallback: () => {
          this.connect.removeConnections(invalidConnections);
          this.relayoutMainGroup(mainGroup);
          this.hideDropIndicator(mainGroup);
        },
        rejectCallback: () => {
          this.setMainGroupRows(mainGroup, prevRows);
          this.hideDropIndicator(mainGroup);
        },
      });
    });
  }

  private hideDropIndicator(mainGroup: Konva.Group): void {
    const indicator = this.getDropIndicator(mainGroup);
    if (indicator) {
      indicator.visible(false);
    }
  }

  private moveItemByDrop(mainGroup: Konva.Group, dragged: Konva.Group): void {
    const rows = this.getMainGroupRows(mainGroup).map((row) => [...row]);
    let sourceRow = -1;
    let sourceCol = -1;

    rows.forEach((row, r) => {
      const c = row.indexOf(dragged);
      if (c >= 0) {
        sourceRow = r;
        sourceCol = c;
      }
    });
    if (sourceRow < 0 || sourceCol < 0) return;

    rows[sourceRow].splice(sourceCol, 1);
    if (rows[sourceRow].length === 0) {
      rows.splice(sourceRow, 1);
    }

    const dropCenterY = dragged.y() + this.getMainGroupItemSize(dragged).height / 2;
    const target = this.resolveDropTarget(rows, dropCenterY);

    if (target.mode === 'insert-row') {
      rows.splice(target.rowIndex, 0, [dragged]);
    } else {
      const targetItems = rows[target.rowIndex];
      const dropCenterX = dragged.x() + this.getMainGroupItemSize(dragged).width / 2;
      let targetCol = targetItems.length;
      for (let c = 0; c < targetItems.length; c += 1) {
        const colCenter = targetItems[c].x() + this.getMainGroupItemSize(targetItems[c]).width / 2;
        if (dropCenterX < colCenter) {
          targetCol = c;
          break;
        }
      }
      targetItems.splice(targetCol, 0, dragged);
    }

    rows.forEach((row, r) => {
      row.forEach((item, c) => {
        item.setAttr(this.mainGroupRowAttr, r);
        item.setAttr(this.mainGroupColAttr, c);
      });
    });
  }

  private resolveDropTarget(
    rows: Konva.Group[][],
    dropCenterY: number
  ): { mode: 'insert-row'; rowIndex: number } | { mode: 'into-row'; rowIndex: number } {
    if (rows.length === 0) {
      return { mode: 'insert-row', rowIndex: 0 };
    }

    const rowRects = rows.map((row) => {
      const tops = row.map((item) => item.y());
      const bottoms = row.map(
        (item) => item.y() + this.getMainGroupItemSize(item).height
      );
      return {
        top: Math.min(...tops),
        bottom: Math.max(...bottoms),
        center: (Math.min(...tops) + Math.max(...bottoms)) / 2,
      };
    });

    if (dropCenterY < rowRects[0].center) {
      return { mode: 'insert-row', rowIndex: 0 };
    }

    for (let i = 0; i < rowRects.length - 1; i += 1) {
      const current = rowRects[i];
      const next = rowRects[i + 1];
      const betweenCenter = (current.center + next.center) / 2;
      if (dropCenterY < betweenCenter) {
        if (dropCenterY >= current.top && dropCenterY <= current.bottom) {
          return { mode: 'into-row', rowIndex: i };
        }
        return { mode: 'insert-row', rowIndex: i + 1 };
      }
    }

    const lastIdx = rowRects.length - 1;
    const last = rowRects[lastIdx];
    if (dropCenterY >= last.top && dropCenterY <= last.bottom) {
      return { mode: 'into-row', rowIndex: lastIdx };
    }
    return { mode: 'insert-row', rowIndex: rowRects.length };
  }

  private getDropIndicator(mainGroup: Konva.Group): Konva.Rect | null {
    return mainGroup.findOne<Konva.Rect>(`.${this.mainGroupDropIndicatorName}`) ?? null;
  }

  private ensureMainGroupFrame(mainGroup: Konva.Group): Konva.Rect {
    const existing = mainGroup.findOne<Konva.Rect>(`.${this.mainGroupFrameName}`);
    if (existing) return existing;

    const frame = new Konva.Rect({
      name: this.mainGroupFrameName,
      x: 0,
      y: 0,
      width: 320,
      height: 180,
      fill: '#F8FAFC',
      stroke: '#CBD5E1',
      strokeWidth: 2,
      cornerRadius: 10,
      listening: false,
    });

    mainGroup.add(frame);
    frame.moveToBottom();
    return frame;
  }

  private ensureDropIndicator(mainGroup: Konva.Group): Konva.Rect {
    const existing = this.getDropIndicator(mainGroup);
    if (existing) return existing;

    const block = new Konva.Rect({
      name: this.mainGroupDropIndicatorName,
      x: this.mainGroupPaddingX - 6,
      y: this.mainGroupPaddingY - 6,
      width: 240,
      height: 56,
      fill: 'rgba(37, 99, 235, 0.12)',
      stroke: '#2563eb',
      strokeWidth: 1.5,
      cornerRadius: 8,
      visible: false,
      listening: false,
    });
    mainGroup.add(block);
    block.moveToTop();
    return block;
  }

  private updateDropIndicator(mainGroup: Konva.Group, draggingY: number): void {
    const indicator = this.ensureDropIndicator(mainGroup);
    const frame = this.ensureMainGroupFrame(mainGroup);
    const rows = this.getMainGroupRows(mainGroup);
    const sorted = rows.flat().sort((a, b) => a.y() - b.y());
    const target = this.resolveDropTarget(rows, draggingY);

    let slotTop = this.mainGroupPaddingY;
    let slotHeight = 56;

    for (let i = 0; i < sorted.length; i += 1) {
      const item = sorted[i];
      const itemSize = this.getMainGroupItemSize(item);
      const itemMid = item.y() + itemSize.height / 2;
      if (draggingY < itemMid) {
        slotTop = item.y() - this.mainGroupRowGap / 2;
        slotHeight = itemSize.height + this.mainGroupRowGap;
        break;
      }

      const isLast = i === sorted.length - 1;
      if (isLast) {
        slotTop = item.y() + itemSize.height + this.mainGroupRowGap / 2;
        slotHeight = itemSize.height + this.mainGroupRowGap;
      }
    }

    const minTop = this.mainGroupPaddingY - this.mainGroupRowGap / 2;
    const maxTop = Math.max(minTop, frame.height() - slotHeight - this.mainGroupPaddingY / 2);
    const clampedTop = Math.max(minTop, Math.min(slotTop, maxTop));

    const indicatorWidth = Math.max(120, frame.width() - this.mainGroupPaddingX * 2 + 16);
    indicator.x(this.mainGroupPaddingX - 8);

    if (target.mode === 'insert-row') {
      // Show a line-like indicator when inserting between rows.
      indicator.y(clampedTop + slotHeight / 2 - 2);
      indicator.width(indicatorWidth);
      indicator.height(4);
      indicator.fill('rgba(37, 99, 235, 0.95)');
      indicator.stroke('#2563eb');
      indicator.strokeWidth(1);
      indicator.cornerRadius(2);
    } else {
      // Show a block indicator when dropping into an existing row.
      indicator.y(clampedTop);
      indicator.width(indicatorWidth);
      indicator.height(slotHeight);
      indicator.fill('rgba(37, 99, 235, 0.12)');
      indicator.stroke('#2563eb');
      indicator.strokeWidth(1.5);
      indicator.cornerRadius(8);
    }

    indicator.moveToTop();
    indicator.visible(true);
  }

  private getMainGroupItems(mainGroup: Konva.Group): Konva.Group[] {
    return mainGroup
      .getChildren()
      .filter(
        (child) =>
          child.getClassName() === 'Group' &&
          Boolean((child as Konva.Node).getAttr(this.mainGroupItemAttr))
      ) as Konva.Group[];
  }

  private getMainGroupRows(mainGroup: Konva.Group): Konva.Group[][] {
    const rowMap = new Map<number, Konva.Group[]>();
    this.getMainGroupItems(mainGroup).forEach((item) => {
      const row = Number(item.getAttr(this.mainGroupRowAttr) ?? 0);
      if (!rowMap.has(row)) rowMap.set(row, []);
      rowMap.get(row)!.push(item);
    });

    return [...rowMap.keys()]
      .sort((a, b) => a - b)
      .map((row) =>
        rowMap
          .get(row)!
          .sort(
            (a, b) =>
              Number(a.getAttr(this.mainGroupColAttr) ?? 0) -
              Number(b.getAttr(this.mainGroupColAttr) ?? 0)
          )
      );
  }

  private getMaxMainGroupRow(mainGroup: Konva.Group): number {
    return this.getMainGroupItems(mainGroup).reduce((max, item) => {
      const row = Number(item.getAttr(this.mainGroupRowAttr) ?? -1);
      return Math.max(max, row);
    }, -1);
  }

  private getMainGroupItemSize(item: Konva.Group): { width: number; height: number } {
    const containerBox = item.findOne<Konva.Rect>('.container-box');
    if (containerBox) {
      return {
        width: Math.max(80, containerBox.width()),
        height: Math.max(40, containerBox.height()),
      };
    }

    const rect = item.getClientRect({ skipTransform: true });
    return {
      width: Math.max(80, rect.width),
      height: Math.max(40, rect.height),
    };
  }

  private logRowsAfterDelay(mainGroup: Konva.Group, delayMs: number): void {
    setTimeout(() => {
      const rows = this.getMainGroupRows(mainGroup);
      rows.forEach((row, index) => {
        const labels = row.map((item) => this.getItemLabel(item));
        console.log(`row${index + 1}`, labels);
      });
    }, delayMs);
  }

  private getItemLabel(item: Konva.Group): string {
    const title = item.findOne<Konva.Text>('.container-title');
    if (title) {
      return title.text();
    }

    const textNode = item.findOne<Konva.Text>('Text');
    return textNode ? textNode.text() : '[unknown]';
  }
}
