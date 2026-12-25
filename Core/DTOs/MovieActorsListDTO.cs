using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Core.DTOs
{
    public class MovieActorsListDTO
    {
        public int ActorID { get; set; }
        public int MovieID { get; set; }
        public string CharacterName { get; set; } = string.Empty;
        public string? FullName { get; set; }
        public string? PhotoPath { get; set; }
    }
}
