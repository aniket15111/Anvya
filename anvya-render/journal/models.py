from django.conf import settings
from django.db import models


class Journal(models.Model):
    owner = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    data = models.JSONField()
    version = models.PositiveIntegerField(default=1)
