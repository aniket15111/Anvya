import json
import logging
from urllib.error import HTTPError
from .email_backend import MailConfigurationError
from django import forms
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.decorators import login_required
from django.contrib.auth.forms import AuthenticationForm
from django.contrib.auth.tokens import PasswordResetTokenGenerator
from django.contrib.auth.views import PasswordResetConfirmView
from django.core.mail import send_mail
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.shortcuts import render, redirect
from django.urls import reverse, reverse_lazy
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_http_methods
from .models import Journal

User = get_user_model()


class EmailForm(forms.Form):
    email = forms.EmailField(max_length=150)


class EmailLoginForm(AuthenticationForm):
    username = forms.EmailField(label='Email', widget=forms.EmailInput(attrs={'autocomplete':'username'}))

    def clean_username(self):
        return self.cleaned_data['username'].lower()


class ActivationToken(PasswordResetTokenGenerator):
    key_salt = 'anvya.signup'

    def _make_hash_value(self, user, timestamp):
        return super()._make_hash_value(user, timestamp) + str(user.is_active)


activation = ActivationToken()


def signup(request):
    form = EmailForm(request.POST or None)
    if request.method == 'POST' and form.is_valid():
        email = form.cleaned_data['email'].lower()
        user, created = User.objects.get_or_create(username=email, defaults={'email': email, 'is_active': False})
        if not user.is_active:
            path = reverse('activate', args=[urlsafe_base64_encode(force_bytes(user.pk)), activation.make_token(user)])
            try:
                send_mail('Create your ANVYA password', 'Open this link within one hour to verify your email and choose a password:\n'+request.build_absolute_uri(path), settings.DEFAULT_FROM_EMAIL, [email])
            except (OSError, MailConfigurationError) as error:
                reason = f'provider HTTP {error.code}' if isinstance(error, HTTPError) else type(error).__name__
                logging.getLogger(__name__).error('Signup email delivery failed: %s', reason)
                form.add_error(None, 'We could not send the verification email. Please try again later.')
                return render(request, 'account.html', {'form': form, 'title': 'Create your ANVYA account', 'action': 'Retry verification'}, status=503)
        return redirect('signup-sent')
    return render(request,'account.html',{'form':form,'title':'Create your ANVYA account','action':'Verify my email'})


class ActivateView(PasswordResetConfirmView):
    template_name = 'account.html'
    token_generator = activation
    success_url = reverse_lazy('login')
    extra_context = {'title':'Choose your password','action':'Create account'}

    @transaction.atomic
    def form_valid(self, form):
        self.user.is_active = True
        return super().form_valid(form)


@login_required
@never_cache
def home(request):
    return render(request,'home.html')


@never_cache
@require_http_methods(['GET','PUT'])
def account(request):
    if not request.user.is_authenticated:
        return JsonResponse({'error':'Sign in required'},status=401)
    records = Journal.objects.filter(owner=request.user)
    if request.method == 'GET':
        record = records.first()
        return JsonResponse({'email':request.user.email,'version':record.version if record else None,'journal':record.data if record else None})
    try:
        body = json.loads(request.body)
        data, version = body['journal'], body['version']
        if not isinstance(data['meals'],list) or not isinstance(data['shopping'],list) or not isinstance(data['profile'],dict):
            raise ValueError()
    except (KeyError,TypeError,ValueError):
        return JsonResponse({'error':'Invalid journal'},status=400)
    if version is None:
        try:
            with transaction.atomic():
                Journal.objects.create(owner=request.user,data=data)
            return JsonResponse({'version':1})
        except IntegrityError:
            pass
    elif type(version) is int and 0 < version < 2147483647 and records.filter(version=version).update(data=data,version=version+1):
        return JsonResponse({'version':version+1})
    return JsonResponse({'error':'Reload the latest journal'},status=409)
