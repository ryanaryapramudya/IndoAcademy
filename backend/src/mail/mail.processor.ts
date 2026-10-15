import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';

@Processor('email-queue')
export class MailProcessor extends WorkerHost {
  async process(job: Job<any, any, string>): Promise<any> {
    switch (job.name) {
      case 'send_activation':
        console.log(`[BullMQ Processor] Memulai pengiriman email aktivasi ke ${job.data.email} (${job.data.name})...`);
        // Simulasikan delay network 2 detik
        await new Promise((resolve) => setTimeout(resolve, 2000));
        console.log(`[BullMQ Processor] SUKSES: Email aktivasi telah terkirim ke ${job.data.email}!`);
        break;

      default:
        console.warn(`[BullMQ Processor] Job name tidak dikenali: ${job.name}`);
    }
  }
}
