import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class MailService {
  constructor(@InjectQueue('email-queue') private emailQueue: Queue) {}

  async queueActivationEmail(email: string, name: string) {
    try {
      await this.emailQueue.add('send_activation', { email, name });
      console.log(`[MailService] Job 'send_activation' ditambahkan ke antrean untuk: ${email}`);
    } catch (err: any) {
      console.warn(`[MailService] Redis belum aktif, skip email queue untuk: ${email}`);
    }
  }
}
