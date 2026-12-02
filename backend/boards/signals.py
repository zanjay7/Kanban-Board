from django.db.models.signals import post_delete
from django.dispatch import receiver
from .models import Column, Card


@receiver(post_delete, sender=Column)
def cleanup_column_presence(sender, instance, **kwargs):
    from .models import Presence
    Presence.objects.filter(column=instance).update(column=None)


@receiver(post_delete, sender=Card)
def cleanup_card_presence(sender, instance, **kwargs):
    from .models import Presence
    Presence.objects.filter(card=instance).update(card=None)