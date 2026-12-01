import sgMail from '@sendgrid/mail';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import { SSP_SEND_GRID_API_KEY } from '../envars';
import { EmailArgs, UID2Sender } from './emailTypes';

type TemplateIdMapping = {
  [key: string]: string;
};

const fileName = fileURLToPath(import.meta.url);
const dirName = path.dirname(fileName);

const jsonPath = path.resolve(dirName, '../templateIdMapping.json');
const templateIdMapping = JSON.parse(fs.readFileSync(jsonPath, 'utf-8')) as TemplateIdMapping;

const isProduction = process.env.NODE_ENV === 'production';
if (isProduction) {
  if (SSP_SEND_GRID_API_KEY === '') {
    throw new Error('Missing environment variable SSP_SEND_GRID_API_KEY');
  }
  sgMail.setApiKey(SSP_SEND_GRID_API_KEY);
}

const findTemplate = (template: string): string => {
  if (template in templateIdMapping) {
    return templateIdMapping[template];
  }
  throw Error('template not exist');
};

export const sendEmail = async ({ to, subject, templateData, template }: EmailArgs) => {
  const message = {
    from: UID2Sender,
    templateId: findTemplate(template),
    personalizations: [
      {
        to,
        // eslint-disable-next-line camelcase
        dynamic_template_data: {
          subject,
          ...templateData,
        },
      },
    ],
  };
  await sgMail.send(message);
};
