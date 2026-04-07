import { Injectable } from '@angular/core';
import Konva from 'konva';
import {
  KonvaConnectService,
  type ConnectOptions,
} from '../../services/konva-connect.service';

@Injectable({
  providedIn: 'root',
})
export class ConnectItemService {
  constructor(private connectService: KonvaConnectService) {}

  connect(
    a: Konva.Group,
    b: Konva.Group,
    options?: ConnectOptions
  ): Konva.Arrow | null {
    return this.connectService.connect(a, b, options);
  }

  removeConnection(arrow: Konva.Arrow | null): void {
    this.connectService.removeConnection(arrow);
  }
}
