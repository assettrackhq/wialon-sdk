import { WialonTransport } from "../core/WialonTransport";
import type { WialonSessionRuntime } from "../core/WialonService";
import { AuthService } from "../services/AuthService";
import { CoreService } from "../services/CoreService";
import { DriversService } from "../services/DriversService";
import { EventsService } from "../services/EventsService";
import { FilesService } from "../services/FilesService";
import { GeofencesService } from "../services/GeofencesService";
import { MaintenanceService } from "../services/MaintenanceService";
import { MessagesService } from "../services/MessagesService";
import { PropertiesService } from "../services/PropertiesService";
import { ReportsService } from "../services/ReportsService";
import { TripsService } from "../services/TripsService";
import { UnitsService } from "../services/UnitsService";
import type { WialonSdkConfig } from "../types/common";

export class WialonSdk implements WialonSessionRuntime {
  readonly transport: WialonTransport;
  readonly auth: AuthService;
  readonly core: CoreService;
  readonly units: UnitsService;
  readonly maintenance: MaintenanceService;
  readonly trips: TripsService;
  readonly drivers: DriversService;
  readonly files: FilesService;
  readonly geofences: GeofencesService;
  readonly events: EventsService;
  readonly properties: PropertiesService;
  readonly reports: ReportsService;
  readonly messages: MessagesService;

  private sessionId: string | null = null;
  private gisSessionId: string | null = null;
  private userId: number | null = null;

  constructor(config: WialonSdkConfig = {}) {
    this.transport = new WialonTransport(config);
    this.auth = new AuthService(this.transport, this);
    this.core = new CoreService(this.transport, this);
    this.units = new UnitsService(this.transport, this);
    this.maintenance = new MaintenanceService(this.transport, this);
    this.trips = new TripsService(this.transport, this);
    this.drivers = new DriversService(this.transport, this);
    this.files = new FilesService(this.transport, this);
    this.geofences = new GeofencesService(this.transport, this);
    this.events = new EventsService(this.transport, this);
    this.properties = new PropertiesService(this.transport, this);
    this.reports = new ReportsService(this.transport, this);
    this.messages = new MessagesService(this.transport, this);
  }

  getSessionId(): string | null {
    return this.sessionId;
  }

  setSessionId(sessionId: string | null): void {
    this.sessionId = sessionId;
  }

  getGisSessionId(): string | null {
    return this.gisSessionId;
  }

  setGisSessionId(gisSessionId: string | null): void {
    this.gisSessionId = gisSessionId;
  }

  getUserId(): number | null {
    return this.userId;
  }

  setUserId(userId: number | null): void {
    this.userId = userId;
  }

  clearSession(): void {
    this.sessionId = null;
    this.gisSessionId = null;
    this.userId = null;
  }
}
