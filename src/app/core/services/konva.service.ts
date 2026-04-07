import { Injectable } from '@angular/core';
import Konva from 'konva';

@Injectable({
  providedIn: 'root'
})
export class KonvaService {
  private stage!: Konva.Stage;
  private layer!: Konva.Layer;

  private virtualWidth = 1000;
  private virtualHeight = 500;

  private gridLayer!: Konva.Layer;


  init(container: HTMLDivElement) {
    this.stage = new Konva.Stage({
      container,
      width: container.offsetWidth,
      height: container.offsetHeight,
      draggable: true
    });

    this.gridLayer = new Konva.Layer();
    this.layer = new Konva.Layer();

    this.stage.add(this.gridLayer);
    this.stage.add(this.layer);

    this.drawGrid();

    this.addZoom();
  this.handleResize(container);
  }

  private drawGrid() {
  this.gridLayer.destroyChildren();

  const size = 20;

  // 👇 พื้นหลังสีขาว
  const bg = new Konva.Rect({
    x: 0,
    y: 0,
    width: this.virtualWidth,
    height: this.virtualHeight,
    fill: '#ffffff',
  });

  this.gridLayer.add(bg);

  // 👇 vertical lines
  for (let x = 0; x < this.virtualWidth; x += size) {
    this.gridLayer.add(new Konva.Line({
      points: [x, 0, x, this.virtualHeight],
      stroke: '#eee',
      strokeWidth: 1,
    }));
  }

  // 👇 horizontal lines
  for (let y = 0; y < this.virtualHeight; y += size) {
    this.gridLayer.add(new Konva.Line({
      points: [0, y, this.virtualWidth, y],
      stroke: '#eee',
      strokeWidth: 1,
    }));
  }

  this.gridLayer.draw();
}

  expandIfNeeded(x: number, y: number) {
    let changed = false;

    if (x > this.virtualWidth - 100) {
      this.virtualWidth += 500;
      changed = true;
    }

    if (y > this.virtualHeight - 100) {
      this.virtualHeight += 500;
      changed = true;
    }

    // 👇 ตรงนี้แหละที่ถาม
    if (changed) {
      this.stage.width(this.virtualWidth);
      this.stage.height(this.virtualHeight);

      this.drawGrid(); // ถ้ามี grid layer
      this.stage.batchDraw();
    }
  }

  getStage() {
    return this.stage;
  }

  getLayer() {
    return this.layer;
  }

  private addZoom() {
    const scaleBy = 1.05;

    this.stage.on('wheel', (e) => {
      e.evt.preventDefault();

      const oldScale = this.stage.scaleX();
      const pointer = this.stage.getPointerPosition();
      if (!pointer) return;

      const mousePointTo = {
        x: (pointer.x - this.stage.x()) / oldScale,
        y: (pointer.y - this.stage.y()) / oldScale,
      };

      const direction = e.evt.deltaY > 0 ? -1 : 1;

      let newScale =
        direction > 0 ? oldScale * scaleBy : oldScale / scaleBy;

      newScale = Math.max(0.3, Math.min(3, newScale));

      this.stage.scale({ x: newScale, y: newScale });

      const newPos = {
        x: pointer.x - mousePointTo.x * newScale,
        y: pointer.y - mousePointTo.y * newScale,
      };

      this.stage.position(newPos);
      this.stage.batchDraw();
    });
  }

  private handleResize(container: HTMLDivElement) {
    window.addEventListener('resize', () => {
      this.stage.width(container.offsetWidth);
      this.stage.height(container.offsetHeight);
      this.stage.batchDraw();
    });
  }
}
