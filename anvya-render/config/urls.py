from django.conf import settings
from django.contrib.auth import views as auth
from django.urls import path, reverse_lazy
from django.views.generic import TemplateView
from journal import views

def message(title, detail):
    if settings.EMAIL_BACKEND == 'django.core.mail.backends.filebased.EmailBackend':
        title = 'Check your local test mailbox'
        detail = ('This development server saves email on this computer. Open the newest message '
                  'addressed to you in the ANVYA project folder anvya-standalone/.dev-mail and '
                  'copy the verification or recovery URL into your browser. Links expire after one hour.')
    return TemplateView.as_view(template_name='account.html',extra_context={'title':title,'detail':detail})

urlpatterns = [
    path('',views.home),
    path('api/account',views.account),
    path('login/',auth.LoginView.as_view(template_name='account.html',authentication_form=views.EmailLoginForm,extra_context={'title':'Welcome back','action':'Sign in'}),name='login'),
    path('logout/',auth.LogoutView.as_view(),name='logout'),
    path('signup/',views.signup,name='signup'),
    path('signup/sent/',message('Check your email','If the address is eligible, you will receive a link to choose your password.'),name='signup-sent'),
    path('activate/<uidb64>/<token>/',views.ActivateView.as_view(),name='activate'),
    path('password/forgot/',auth.PasswordResetView.as_view(template_name='account.html',email_template_name='reset_email.txt',success_url=reverse_lazy('reset-sent'),extra_context={'title':'Reset your password','action':'Send reset link'}),name='forgot'),
    path('password/sent/',message('Check your email','If your email matches an active account, a recovery link is on its way.'),name='reset-sent'),
    path('password/reset/<uidb64>/<token>/',auth.PasswordResetConfirmView.as_view(template_name='account.html',success_url=reverse_lazy('login'),extra_context={'title':'Choose a new password','action':'Save password'}),name='password_reset_confirm'),
]
