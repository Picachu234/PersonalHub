export interface SystemStatus {
    application: string;
    status: string;
    machineName: string;
    operatingSystem: string;
    isWindows: boolean;
    serverTimeUtc: string;
    processId: number;
  }
  
  export async function getSystemStatus(): Promise<SystemStatus> {
    const response = await fetch("/api/system/status");
  
    if (!response.ok) {
      throw new Error(`Ошибка API: HTTP ${response.status}`);
    }
  
    return response.json() as Promise<SystemStatus>;
  }