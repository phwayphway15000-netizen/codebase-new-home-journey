import * as React from 'react'
import { Body, Container, Head, Heading, Hr, Html, Img, Preview, Text } from '@react-email/components'
import logoAsset from '@/assets/academy-logo-email.png.asset.json'
import { brand, container, EMAIL_SITE_NAME, footer, h1, main, text } from './brand'
import type { TemplateEntry } from './registry'

export const EMAIL_TEST_LOGO_URL = new URL(logoAsset.url, 'https://lms.aitoolsbydavid.space').href

export function EmailDeliveryTest() {
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>Academy email delivery test. No action is required.</Preview>
      <Body style={main}>
        <Container style={container}>
          <Img src={EMAIL_TEST_LOGO_URL} width="96" height="96" alt="Collin AI Marketing Academy — official Collin logo" style={{ display: 'block', margin: '0 0 20px' }} />
          <Text style={brand}>{EMAIL_SITE_NAME}</Text>
          <Heading style={h1}>Email delivery test</Heading>
          <Text style={text}>This is a test of the academy email notification system. No action is required.</Text>
          <Hr />
          <Text style={footer}>Collin Consulting</Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: EmailDeliveryTest,
  subject: 'Collin AI Marketing Academy — Email Delivery Test',
  displayName: 'Academy email delivery test',
  previewData: {},
  // This one-off owner-authorized test must never target another recipient.
  to: 'thawzinaung107@gmail.com',
} satisfies TemplateEntry