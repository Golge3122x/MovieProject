using System.ComponentModel.DataAnnotations;

namespace Core.DTOs;

public sealed class MovieRoleDTO
{
    [Range(1, int.MaxValue)]
    public int ActorID { get; set; }
    [MaxLength(100)]
    public string? CharacterName { get; set; }
}
