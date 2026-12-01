import { SSP_WEB_BASE_URL } from '../envars';
import { getLoggers, TraceId } from '../helpers/loggingHelpers';
import { EmailArgs } from './emailTypes';
import * as NodemailerService from './nodemailerService';
import * as SendGridService from './sendGridService';

export function createEmailService() {
  const isProduction = process.env.NODE_ENV === 'production';

  // Emails are best-effort: callers send them after their database writes, so a failure is
  // logged rather than failing the request.
  async function sendEmail(args: EmailArgs, traceId: TraceId): Promise<void> {
    const emailArgs = {
      ...args,
      templateData: {
        ...args.templateData,
        baseUrl: SSP_WEB_BASE_URL,
      },
    };
    try {
      if (isProduction) {
        await SendGridService.sendEmail(emailArgs);
      } else {
        await NodemailerService.sendEmail(emailArgs);
      }
    } catch (err: unknown) {
      const { errorLogger } = getLoggers();
      errorLogger.error(`Send email failed: ${err}`, traceId);
    }
  }

  return { sendEmail };
}
