import { Injectable } from '@angular/core';
import Konva from 'konva';
import type { AnchorSide } from './connect-item.model';

@Injectable({
  providedIn: 'root',
})
export class ConnectRulesService {
  private readonly containerBoxSelector = '.container-box';
  private readonly mainGroupName = 'main-group';
  private readonly mainGroupItemAttr = 'mainGroupItem';
  private readonly mainGroupRowAttr = 'mainGroupRow';

  canConnectInContainerFlow(a: Konva.Group, b: Konva.Group): boolean {
    const mainA = this.findMainGroupAncestor(a);
    const mainB = this.findMainGroupAncestor(b);
    if (!mainA || !mainB || mainA !== mainB) {
      return false;
    }

    const parentA = a.getParent();
    const parentB = b.getParent();
    if (!parentA || parentA !== parentB) return true;
    if (parentA.getClassName() !== 'Group') return true;

    const container = parentA as Konva.Group;
    const hasContainerBox = !!container.findOne(this.containerBoxSelector);
    if (!hasContainerBox) {
      return this.canConnectByMainGroupRow(a, b);
    }

    const rowA = a.getAttr('laneRow');
    const rowB = b.getAttr('laneRow');
    if (typeof rowA !== 'number' || typeof rowB !== 'number') {
      return this.canConnectByMainGroupRow(a, b);
    }
    return rowB > rowA;
  }

  getContainerFlowAnchorSides(
    a: Konva.Group,
    b: Konva.Group
  ): { from: AnchorSide; to: AnchorSide } | null {
    const parentA = a.getParent();
    const parentB = b.getParent();
    if (!parentA || parentA !== parentB) return null;
    if (parentA.getClassName() !== 'Group') return null;

    const container = parentA as Konva.Group;
    const hasContainerBox = !!container.findOne(this.containerBoxSelector);
    if (!hasContainerBox) return null;

    const rowA = a.getAttr('laneRow');
    const rowB = b.getAttr('laneRow');
    if (typeof rowA !== 'number' || typeof rowB !== 'number') return null;
    if (rowB > rowA) return { from: 'bottom', to: 'top' };
    return null;
  }

  private findMainGroupAncestor(node: Konva.Node): Konva.Group | null {
    let current: Konva.Node | null = node;
    while (current) {
      if (
        current.getClassName() === 'Group' &&
        current.name() === this.mainGroupName
      ) {
        return current as Konva.Group;
      }
      current = current.getParent();
    }
    return null;
  }

  private canConnectByMainGroupRow(a: Konva.Group, b: Konva.Group): boolean {
    const ownerA = this.findMainGroupOwnerItem(a);
    const ownerB = this.findMainGroupOwnerItem(b);
    if (!ownerA || !ownerB) return false;

    const rowA = Number(ownerA.getAttr(this.mainGroupRowAttr));
    const rowB = Number(ownerB.getAttr(this.mainGroupRowAttr));
    if (!Number.isFinite(rowA) || !Number.isFinite(rowB)) return false;
    return rowB > rowA;
  }

  findMainGroupOwnerItem(node: Konva.Node): Konva.Group | null {
    let current: Konva.Node | null = node;
    while (current) {
      if (
        current.getClassName() === 'Group' &&
        Boolean(current.getAttr(this.mainGroupItemAttr))
      ) {
        return current as Konva.Group;
      }
      if (
        current.getClassName() === 'Group' &&
        current.name() === this.mainGroupName
      ) {
        break;
      }
      current = current.getParent();
    }
    return null;
  }
}
