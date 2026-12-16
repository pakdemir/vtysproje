using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using OBS.Api.Services;

namespace OBS.Api.Controllers;

[ApiController]
public abstract class BaseApiController : ControllerBase
{
    protected int CurrentUserId
    {
        get
        {
            var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            return int.TryParse(claim, out int id) ? id : 0;
        }
    }

    protected string CurrentUserName => User.FindFirst(ClaimTypes.Name)?.Value ?? "Sistem";
    protected string CurrentUserRole => User.FindFirst(ClaimTypes.Role)?.Value ?? "Kullanici";
    protected bool IsAdmin => string.Equals(CurrentUserRole, "Admin", StringComparison.OrdinalIgnoreCase);

    protected async Task<bool> CheckPermissionAsync(IAuthService authService, string tableName, string action)
    {
        if (IsAdmin) return true;
        return await authService.HasPermissionAsync(CurrentUserId, CurrentUserRole, tableName, action);
    }
}
