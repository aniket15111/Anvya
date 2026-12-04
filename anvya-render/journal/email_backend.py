"""Transactional signup and recovery messages over HTTPS."""
import json
import os
from email.utils import parseaddr
from urllib.request import Request, urlopen

from django.core.mail.backends.base import BaseEmailBackend


class MailConfigurationError(ValueError):
    pass


class BrevoBackend(BaseEmailBackend):
    def send_messages(self, email_messages):
        key = os.getenv('BREVO_API_KEY', '').strip()
        if not key:
            raise MailConfigurationError('BREVO_API_KEY is missing')
        sent = 0
        for message in email_messages:
            name, address = parseaddr(message.from_email)
            payload = {
                'sender': {'name': name or 'ANVYA', 'email': address},
                'to': [{'email': email} for email in message.to],
                'subject': message.subject,
                'textContent': message.body,
            }
            request = Request('https://api.brevo.com/v3/smtp/email',
                              data=json.dumps(payload).encode(),
                              headers={'Content-Type': 'application/json',
                                       'api-key': key})
            try:
                with urlopen(request, timeout=12):
                    sent += 1
            except OSError:
                if not self.fail_silently:
                    raise
        return sent
